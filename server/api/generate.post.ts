/* =============================================================
 * POST /api/generate   (multipart/form-data)
 *   image     the garment photo (file; the browser already resized it to JPEG)
 *   modelId   woman | man | curvy
 *   sceneId   studio-white | city | ...
 *   discount  optional number 1–90 (sticker drawn later by code)
 * Returns the new Job. The browser then polls GET /api/jobs/:id.
 * ============================================================= */
import { MAX_DISCOUNT, MODELS, PHOTOS_PER_GENERATION, SCENES } from '#shared/catalog';
import type { Job } from '#shared/types';
import { fail, requireUser } from '../utils/auth';
import { buildPrompt, fashnApiKey, submitProductToModel } from '../utils/fashn';
import { makeDemoPhotos, prepareUpload } from '../utils/imaging';
import { db } from '../utils/store';

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export default defineEventHandler(async (event): Promise<Job> => {
  const user = await requireUser(event);
  const store = db(event);

  /* ---- 1. Read and validate the form ---- */
  const form = (await readMultipartFormData(event)) ?? [];
  const field = (name: string) => form.find((f) => f.name === name && !f.filename)?.data.toString('utf8').trim() ?? '';
  const file = form.find((f) => f.name === 'image' && f.filename);

  if (!file?.data?.length) fail(400, 'NO_IMAGE');
  if (file.data.length > MAX_UPLOAD_BYTES) fail(413, 'IMAGE_TOO_LARGE');

  const modelId = field('modelId');
  const sceneId = field('sceneId');
  if (!MODELS.some((m) => m.id === modelId) || !SCENES.some((s) => s.id === sceneId)) fail(400, 'BAD_PRESET');

  const discountNum = Math.round(Number(field('discount')));
  const discount = discountNum >= 1 && discountNum <= MAX_DISCOUNT ? discountNum : null;

  const upload = prepareUpload(new Uint8Array(file.data)); // throws BAD_IMAGE if not JPEG/PNG/WebP

  /* ---- 2. Spend one generation (free first, then paid credits) ---- */
  const reservation = await store.reserveGeneration(user.email);

  const job: Job = {
    id: crypto.randomUUID(),
    email: user.email,
    status: 'processing',
    modelId,
    sceneId,
    discount,
    paid: reservation.paid,
    outputs: 0,
    demo: !fashnApiKey(event),
    createdAt: new Date().toISOString(),
  };

  try {
    if (job.demo) {
      /* ---- 3a. DEMO: no FASHN key → placeholder photos, no AI cost ---- */
      const scene = SCENES.find((s) => s.id === sceneId)!;
      const photos = await makeDemoPhotos(upload.bytes, scene.colors, PHOTOS_PER_GENERATION);
      for (const [i, photo] of photos.entries()) await store.saveImage(job.id, i, photo);
      job.outputs = photos.length;
      job.status = 'completed';
      job.finishedAt = new Date().toISOString();
    } else {
      /* ---- 3b. Real AI: send to FASHN product-to-model ---- */
      job.fashnId = await submitProductToModel(event, {
        productImage: upload.dataUri,
        prompt: buildPrompt(modelId, sceneId),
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
