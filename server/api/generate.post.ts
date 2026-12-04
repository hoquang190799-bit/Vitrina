/* =============================================================
 * POST /api/generate   (multipart/form-data)
 *   image           garment photo (file, already resized to JPEG by the browser)
 *   modelType       'ai' | 'preset' | 'upload'
 *   modelId         AI model id (woman|man|curvy) or catalog model id
 *   modelPhoto      file, when modelType = 'upload' (shop's own model)
 *   backgroundType  'preset' | 'upload'
 *   backgroundId    background preset id
 *   backgroundPhoto file, when backgroundType = 'upload'
 *   discount        optional 1–90 (sticker drawn later by code)
 * Returns the new Job. The browser then polls GET /api/jobs/:id.
 *
 * AI pipelines:
 *   'gemini' Google Gemini (if configured): garment + model photo + background → finished photo,
 *            3 photos made right here (the request waits ~20–40 s)
 *   'p2m'   AI model  → product-to-model with the background as reference (1 step)
 *   'tryon' model photo → tryon-max → background-remove → placed on the background (2 steps)
 * ============================================================= */
import { ALLOW_MODEL_UPLOAD, BACKGROUNDS, MAX_DISCOUNT, MODELS, PHOTOS_PER_GENERATION, PRESET_MODELS, presetModelImage } from '#shared/catalog';
import type { Job } from '#shared/types';
import { loadPublicFile, toDataUri } from '../utils/assets';
import { fail, requireUser } from '../utils/auth';
import { buildPrompt, fashnApiKey, submitProductToModel, submitTryOn } from '../utils/fashn';
import { geminiEnabled } from '../utils/gemini';
import { makeDemoPhotos, prepareUpload } from '../utils/imaging';
import { BACKGROUND_SLOT, runGeminiJob } from '../utils/jobs';
import { db } from '../utils/store';

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export default defineEventHandler(async (event): Promise<Job> => {
  const user = await requireUser(event);
  const store = db(event);

  /* ---- 1. Read and validate the form ---- */
  const form = (await readMultipartFormData(event)) ?? [];
  const field = (name: string) => form.find((f) => f.name === name && !f.filename)?.data.toString('utf8').trim() ?? '';
  const fileField = (name: string) => {
    const f = form.find((p) => p.name === name && p.filename);
    if (!f?.data?.length) return null;
    if (f.data.length > MAX_UPLOAD_BYTES) fail(413, 'IMAGE_TOO_LARGE');
    return prepareUpload(new Uint8Array(f.data)); // throws BAD_IMAGE if not JPEG/PNG/WebP
  };

  const garment = fileField('image');
  if (!garment) fail(400, 'NO_IMAGE');

  // Who wears it
  const modelType = field('modelType') || 'ai';
  const modelId = field('modelId');
  let jobModelId: string;
  let modelPhoto: Uint8Array | null = null;
  if (modelType === 'ai') {
    if (!MODELS.some((m) => m.id === modelId)) fail(400, 'BAD_PRESET');
    jobModelId = modelId;
  } else if (modelType === 'preset') {
    const preset = PRESET_MODELS.find((m) => m.id === modelId && m.ready);
    if (!preset) fail(400, 'BAD_PRESET');
    modelPhoto = await loadPublicFile(event, presetModelImage(preset.id));
    jobModelId = `preset:${preset.id}`;
  } else if (modelType === 'upload' && ALLOW_MODEL_UPLOAD) {
    const upload = fileField('modelPhoto');
    if (!upload) fail(400, 'NO_MODEL_PHOTO');
    modelPhoto = upload.bytes;
    jobModelId = 'upload';
  } else {
    fail(400, 'BAD_PRESET');
  }

  // Where (background)
  const backgroundType = field('backgroundType') || 'preset';
  let background: Uint8Array;
  let jobBackgroundId: string;
  if (backgroundType === 'upload') {
    const upload = fileField('backgroundPhoto');
    if (!upload) fail(400, 'NO_BACKGROUND_PHOTO');
    background = upload.bytes;
    jobBackgroundId = 'upload';
  } else {
    const preset = BACKGROUNDS.find((b) => b.id === field('backgroundId'));
    if (!preset) fail(400, 'BAD_PRESET');
    background = await loadPublicFile(event, preset.image);
    jobBackgroundId = preset.id;
  }

  const discountNum = Math.round(Number(field('discount')));
  const discount = discountNum >= 1 && discountNum <= MAX_DISCOUNT ? discountNum : null;

  const useGemini = geminiEnabled(event);

  /* ---- 2. Spend one generation (free first, then paid credits) ---- */
  const reservation = await store.reserveGeneration(user.email);

  const job: Job = {
    id: crypto.randomUUID(),
    email: user.email,
    status: 'processing',
    modelId: jobModelId,
    sceneId: jobBackgroundId,
    pipeline: useGemini ? 'gemini' : modelPhoto ? 'tryon' : 'p2m',
    stage: useGemini ? undefined : 'generate',
    discount,
    paid: reservation.paid,
    outputs: 0,
    demo: !useGemini && !fashnApiKey(event),
    createdAt: new Date().toISOString(),
  };

  if (job.pipeline === 'gemini') {
    /* ---- 3. Gemini: saved first (an interrupted request is cleaned up and refunded by utils/jobs.ts) ---- */
    try {
      await store.createJob(job);
    } catch (err) {
      await store.refundGeneration(user.email, reservation.paid);
      throw err;
    }
    const preset = MODELS.find((m) => m.id === jobModelId);
    return runGeminiJob(event, job, {
      garment: garment.bytes,
      modelPhoto,
      background,
      modelDescription: preset?.prompt,
      backgroundHint: BACKGROUNDS.find((b) => b.id === jobBackgroundId)?.prompt,
    });
  }

  try {
    if (job.demo) {
      /* ---- 3a. DEMO: no FASHN key → product on the chosen background, no AI cost ---- */
      const photos = await makeDemoPhotos(garment.bytes, background, PHOTOS_PER_GENERATION);
      for (const [i, photo] of photos.entries()) await store.saveImage(job.id, i, photo);
      job.outputs = photos.length;
      job.status = 'completed';
      job.finishedAt = new Date().toISOString();
    } else if (job.pipeline === 'p2m') {
      /* ---- 3b. AI model in front of the background (1 step) ---- */
      job.fashnId = await submitProductToModel(event, {
        productImage: garment.dataUri,
        backgroundImage: toDataUri(background),
        prompt: buildPrompt(jobModelId, jobBackgroundId),
        numImages: PHOTOS_PER_GENERATION,
      });
    } else {
      /* ---- 3c. Model photo: try-on now; cut-out + background later (see utils/jobs.ts) ---- */
      if (jobBackgroundId === 'upload') await store.saveImage(job.id, BACKGROUND_SLOT, background);
      job.fashnId = await submitTryOn(event, {
        productImage: garment.dataUri,
        modelImage: toDataUri(modelPhoto!),
        numImages: PHOTOS_PER_GENERATION,
      });
    }
    await store.createJob(job);
    return job;
  } catch (err) {
    await store.refundGeneration(user.email, reservation.paid); // AI didn't start → give the generation back
    throw err;
  }
});
