/* =============================================================
 * server/utils/jobs.ts: follow the AI until the photos are ready
 * -------------------------------------------------------------
 * The browser polls GET /api/jobs/:id every few seconds; each poll
 * checks FASHN once and moves the job forward:
 *
 *  'p2m'   stage generate → photos ready → done
 *  'tryon' stage generate → try-on photos ready → send each to
 *          background-remove → stage cutout → place every cut-out on
 *          the chosen background → done
 *
 * FASHN links expire after 3 days, so images are downloaded and kept.
 * If the AI fails, the generation is refunded. If only the cut-out step
 * fails, the try-on photos are delivered as they are (no refund).
 * ============================================================= */
import type { H3Event } from 'h3';
import { BACKGROUNDS } from '#shared/catalog';
import type { Job } from '#shared/types';
import { loadPublicFile } from './assets';
import { PHOTOS_PER_GENERATION } from '#shared/catalog';
import { fashnErrorCode, getPredictionStatus, submitBackgroundRemove } from './fashn';
import { buildGeminiPrompt, GEMINI_POSES, geminiConfig, GeminiError, generateImage, type GeminiTarget } from './gemini';
import { placeOnBackground, toJpeg } from './imaging';
import { db } from './store';

/** Storage slot for a background the shop uploaded (photos use slots 0, 1, 2…). */
export const BACKGROUND_SLOT = 100;

const MAX_WAIT_MS = 15 * 60_000; // give up after 15 minutes
const GEMINI_MAX_MS = 5 * 60_000;
const busy = new Set<string>(); // jobs being checked by THIS server right now

async function failJob(event: H3Event, job: Job, code: string): Promise<Job> {
  const patch = { status: 'failed' as const, errorCode: code, finishedAt: new Date().toISOString() };
  if (await db(event).finishJob(job.id, patch)) await db(event).refundGeneration(job.email, job.paid);
  return { ...job, ...patch };
}

async function completeJob(event: H3Event, job: Job, outputs: number): Promise<Job> {
  const patch = { status: 'completed' as const, outputs, finishedAt: new Date().toISOString() };
  await db(event).finishJob(job.id, patch);
  return { ...job, ...patch };
}

async function download(url: string): Promise<Uint8Array> {
  return new Uint8Array((await $fetch(url, { responseType: 'arrayBuffer', timeout: 60_000 })) as ArrayBuffer);
}

async function backgroundFor(event: H3Event, job: Job): Promise<Uint8Array> {
  if (job.sceneId === 'upload') {
    const bytes = await db(event).getImage(job.id, BACKGROUND_SLOT);
    if (bytes) return bytes;
  }
  const preset = BACKGROUNDS.find((b) => b.id === job.sceneId) ?? BACKGROUNDS[0]!;
  return loadPublicFile(event, preset.image);
}

export async function refreshJob(event: H3Event, job: Job): Promise<Job> {
  if (job.status !== 'processing' || busy.has(job.id)) return job;
  // Gemini photos are made inside POST /api/generate. Still 'processing' after 5 min = that request
  // was interrupted (e.g. the tab was closed) → fail it and give the generation back.
  if (job.pipeline === 'gemini') {
    return Date.now() - new Date(job.createdAt).getTime() > GEMINI_MAX_MS ? failJob(event, job, 'AI_TIMEOUT') : job;
  }
  if (!job.fashnId) return job;
  busy.add(job.id);
  try {
    if (Date.now() - new Date(job.createdAt).getTime() > MAX_WAIT_MS) return await failJob(event, job, 'AI_TIMEOUT');
    return job.stage === 'cutout' ? await advanceCutout(event, job) : await advanceGenerate(event, job);
  } catch (err: any) {
    console.warn('[jobs] check failed, will retry:', err?.message);
    return job; // temporary problem → the next poll tries again
  } finally {
    busy.delete(job.id);
  }
}

/** Step 1: the main AI photo generation. */
async function advanceGenerate(event: H3Event, job: Job): Promise<Job> {
  const prediction = await getPredictionStatus(event, job.fashnId!);

  if (prediction.status === 'failed') {
    console.warn('[jobs] FASHN failed:', prediction.error);
    return failJob(event, job, fashnErrorCode(prediction.error?.name));
  }
  if (prediction.status !== 'completed') return job; // starting / in_queue / processing

  const urls = (prediction.output ?? []).slice(0, 4);
  if (!urls.length) return failJob(event, job, 'AI_FAILED');

  // Keep the generated photos now (also the fallback if the cut-out step fails).
  for (const [i, url] of urls.entries()) await db(event).saveImage(job.id, i, await download(url));

  if (job.pipeline !== 'tryon') return completeJob(event, job, urls.length);

  // Try-on done → cut the person out of each photo.
  const cutoutIds: string[] = [];
  for (const url of urls) cutoutIds.push(await submitBackgroundRemove(event, url));
  const patch = { status: 'processing' as const, pipeline: job.pipeline, stage: 'cutout' as const, cutoutIds, outputs: urls.length };
  await db(event).finishJob(job.id, patch);
  return { ...job, ...patch };
}

/** Step 2 (model photos only): place each cut-out on the chosen background. */
async function advanceCutout(event: H3Event, job: Job): Promise<Job> {
  const ids = job.cutoutIds ?? [];
  const results = await Promise.all(ids.map((id) => getPredictionStatus(event, id)));
  if (results.some((r) => r.status !== 'completed' && r.status !== 'failed')) return job; // still working

  const background = await backgroundFor(event, job);
  for (const [i, r] of results.entries()) {
    const url = r.status === 'completed' ? r.output?.[0] : undefined;
    if (!url) continue; // keep the try-on photo for this one
    try {
      await db(event).saveImage(job.id, i, await placeOnBackground(await download(url), background));
    } catch (err: any) {
      console.warn('[jobs] compositing failed, keeping try-on photo:', err?.message);
    }
  }
  return completeJob(event, job, ids.length);
}

/* ---------- Gemini: all 3 photos in one go ---------- */
/** Google often answers 429 "Resource exhausted" for a moment: wait a bit and try again (up to 3 more times). */
async function withRetry<T>(task: () => Promise<T>, delays = [3000, 6000, 10000]): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await task();
    } catch (err) {
      if (!(err instanceof GeminiError && err.code === 'AI_BUSY') || attempt >= delays.length) throw err;
      await new Promise((r) => setTimeout(r, delays[attempt]! + Math.random() * 1000));
    }
  }
}

/**
 * Tries each model in order. A busy model (429) gets one quick retry, then the next model
 * takes over; the LAST model gets the full retries.
 */
async function withFallback<T>(targets: GeminiTarget[], run: (t: GeminiTarget) => Promise<T>): Promise<T> {
  for (const [i, target] of targets.entries()) {
    const last = i === targets.length - 1;
    try {
      return await withRetry(() => run(target), last ? undefined : [2000]);
    } catch (err) {
      const canFallBack = err instanceof GeminiError && ['AI_BUSY', 'AI_NOT_CONFIGURED'].includes(err.code);
      if (last || !canFallBack) throw err;
      console.warn(`[jobs] ${target.model} unavailable (${(err as GeminiError).code}), trying ${targets[i + 1]!.model}`);
    }
  }
  throw new GeminiError('AI_FAILED', 'no model');
}

/**
 * Makes the photos with Gemini (in parallel, one pose each) and finishes the job.
 * Some photos failing is OK (the shop gets the others); all failing → refund.
 */
export async function runGeminiJob(
  event: H3Event,
  job: Job,
  input: { garment: Uint8Array; modelPhoto: Uint8Array | null; background: Uint8Array; modelDescription?: string; backgroundHint?: string }
): Promise<Job> {
  const images = [input.garment, ...(input.modelPhoto ? [input.modelPhoto] : []), input.background];
  const { targets } = geminiConfig(event);
  const results = await Promise.allSettled(
    GEMINI_POSES.slice(0, PHOTOS_PER_GENERATION).map((pose, i) =>
      // Start the 3 requests 1.5 s apart: fewer "too many requests" answers.
      new Promise((r) => setTimeout(r, i * 1500)).then(() =>
        withFallback(targets, (target) =>
          generateImage(
            event,
            {
              prompt: buildGeminiPrompt({ modelPhoto: !!input.modelPhoto, modelDescription: input.modelDescription, backgroundHint: input.backgroundHint, pose }),
              images,
            },
            target
          )
        )
      )
    )
  );

  let saved = 0;
  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    try {
      await db(event).saveImage(job.id, saved, toJpeg(r.value));
      saved++;
    } catch (err: any) {
      console.warn('[jobs] could not save a Gemini photo:', err?.message);
    }
  }
  if (saved > 0) return completeJob(event, job, saved);

  const firstError = results.find((r): r is PromiseRejectedResult => r.status === 'rejected')?.reason;
  console.warn('[jobs] Gemini failed:', firstError?.message);
  return failJob(event, job, firstError instanceof GeminiError ? firstError.code : 'AI_FAILED');
}
