/* =============================================================
 * server/utils/jobs.ts: follow a FASHN prediction until it's done
 * -------------------------------------------------------------
 * The browser polls GET /api/jobs/:id every few seconds. Each poll asks
 * FASHN once; when the photos are ready we download and store them
 * (FASHN links expire after 3 days). If the AI fails, the generation is
 * refunded. `finishJob` only succeeds once, so a job is never refunded
 * twice, even with several servers.
 * ============================================================= */
import type { H3Event } from 'h3';
import type { Job } from '#shared/types';
import { fashnErrorCode, getPredictionStatus } from './fashn';
import { db } from './store';

const MAX_WAIT_MS = 15 * 60_000; // give up after 15 minutes
const busy = new Set<string>(); // jobs being checked by THIS server right now

async function failJob(event: H3Event, job: Job, code: string): Promise<Job> {
  const patch = { status: 'failed' as const, errorCode: code, finishedAt: new Date().toISOString() };
  if (await db(event).finishJob(job.id, patch)) await db(event).refundGeneration(job.email, job.paid);
  return { ...job, ...patch };
}

export async function refreshJob(event: H3Event, job: Job): Promise<Job> {
  if (job.status !== 'processing' || !job.fashnId || busy.has(job.id)) return job;
  busy.add(job.id);
  try {
    if (Date.now() - new Date(job.createdAt).getTime() > MAX_WAIT_MS) return await failJob(event, job, 'AI_TIMEOUT');

    let prediction;
    try {
      prediction = await getPredictionStatus(event, job.fashnId);
    } catch (err: any) {
      console.warn('[jobs] status check failed, will retry:', err?.message);
      return job; // temporary network problem → the next poll tries again
    }

    if (prediction.status === 'failed') {
      console.warn('[jobs] FASHN failed:', prediction.error);
      return await failJob(event, job, fashnErrorCode(prediction.error?.name));
    }

    if (prediction.status === 'completed') {
      const urls = (prediction.output ?? []).slice(0, 4);
      if (!urls.length) return await failJob(event, job, 'AI_FAILED');

      for (const [index, url] of urls.entries()) {
        const bytes = await $fetch(url, { responseType: 'arrayBuffer', timeout: 60_000 });
        await db(event).saveImage(job.id, index, new Uint8Array(bytes as ArrayBuffer));
      }
      const patch = { status: 'completed' as const, outputs: urls.length, finishedAt: new Date().toISOString() };
      await db(event).finishJob(job.id, patch);
      return { ...job, ...patch };
    }

    return job; // still starting / in_queue / processing
  } finally {
    busy.delete(job.id);
  }
}
