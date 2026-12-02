/* =============================================================
 * server/utils/fashn.ts: FASHN AI API (https://docs.fashn.ai)
 * -------------------------------------------------------------
 *   POST https://api.fashn.ai/v1/run        → { id }
 *   GET  https://api.fashn.ai/v1/status/:id → { status, output[], error }
 * Output URLs expire after 3 days, so we download and keep the images.
 *
 * Models used:
 *   • product-to-model  garment photo → AI person wearing it, in front of
 *                       the chosen background (background_reference)
 *   • tryon-max         garment photo + a MODEL PHOTO (catalog or shop's own)
 *                       → that exact person wearing the garment
 *   • background-remove cut the person out, so we can place them on the
 *                       chosen background ourselves (imaging.ts)
 * ============================================================= */
import type { H3Event } from 'h3';
import { BACKGROUNDS, MODELS } from '#shared/catalog';
import { fail } from './auth';

const FASHN_BASE = 'https://api.fashn.ai/v1';

export function fashnApiKey(event: H3Event): string {
  return String(useRuntimeConfig(event).fashnApiKey || '').trim();
}

function generationMode(event: H3Event) {
  const mode = String(useRuntimeConfig(event).fashnGenerationMode || 'fast');
  return ['fast', 'balanced', 'quality'].includes(mode) ? mode : 'fast';
}

/** English prompt for an AI model (no photo) in front of a background. */
export function buildPrompt(modelId: string, backgroundId: string): string {
  const model = MODELS.find((m) => m.id === modelId) ?? MODELS[0]!;
  const background = BACKGROUNDS.find((b) => b.id === backgroundId);
  return [
    `Professional e-commerce fashion photo of ${model.prompt}, wearing the exact garment from the product image.`,
    background ? `Setting: ${background.prompt}, matching the background reference image.` : 'Setting: the scene shown in the background reference image.',
    'Full body or three-quarter shot, the full garment clearly visible, natural confident pose,',
    'true-to-product colors, fabric and fit, sharp focus, high-end catalog photography. No text, no logos added, no watermark.',
  ].join(' ');
}

/** Sends one job to FASHN and returns its prediction id. */
async function run(event: H3Event, modelName: string, inputs: Record<string, unknown>): Promise<string> {
  try {
    const res = await $fetch<{ id?: string; error?: unknown }>(`${FASHN_BASE}/run`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${fashnApiKey(event)}` },
      body: { model_name: modelName, inputs },
      timeout: 60_000,
    });
    if (!res?.id) throw new Error(`No prediction id: ${JSON.stringify(res?.error)}`);
    return res.id;
  } catch (err: any) {
    const status = err?.response?.status ?? err?.statusCode;
    const apiError = err?.data?.error;
    console.error(`[fashn] ${modelName} failed:`, status, apiError, err?.data?.message || err?.message);
    if (status === 429 && apiError === 'OutOfCredits') fail(503, 'AI_OUT_OF_CREDITS');
    if (status === 429) fail(503, 'AI_BUSY');
    if (status === 401) fail(503, 'AI_NOT_CONFIGURED');
    fail(502, 'AI_FAILED');
  }
}

/** AI model (no photo) wearing the garment, in front of the background image. */
export function submitProductToModel(event: H3Event, input: { productImage: string; backgroundImage: string; prompt: string; numImages: number }) {
  return run(event, 'product-to-model', {
    product_image: input.productImage,
    background_reference: input.backgroundImage,
    prompt: input.prompt,
    aspect_ratio: '4:5', // Instagram feed format; we also make 1:1 and 9:16 versions
    resolution: '1k',
    generation_mode: generationMode(event),
    num_images: input.numImages,
    output_format: 'jpeg',
    seed: Math.floor(Math.random() * 1_000_000),
  });
}

/** A real model photo wearing the garment (keeps the person and pose). */
export function submitTryOn(event: H3Event, input: { productImage: string; modelImage: string; numImages: number }) {
  return run(event, 'tryon-max', {
    product_image: input.productImage,
    model_image: input.modelImage,
    resolution: '1k',
    generation_mode: generationMode(event),
    num_images: input.numImages,
    output_format: 'jpeg',
    seed: Math.floor(Math.random() * 1_000_000),
  });
}

/** Transparent PNG cut-out of the person in a photo (1 credit). */
export function submitBackgroundRemove(event: H3Event, imageUrl: string) {
  return run(event, 'background-remove', { image: imageUrl });
}

export interface FashnStatus {
  id: string;
  status: 'starting' | 'in_queue' | 'processing' | 'completed' | 'failed';
  output?: string[];
  error?: { name?: string; message?: string } | null;
}

export async function getPredictionStatus(event: H3Event, id: string): Promise<FashnStatus> {
  return $fetch<FashnStatus>(`${FASHN_BASE}/status/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${fashnApiKey(event)}` },
    timeout: 30_000,
  });
}

/** Maps FASHN runtime errors to codes the UI can explain. */
export function fashnErrorCode(name?: string): string {
  if (name === 'ContentModerationError') return 'AI_MODERATION';
  if (name === 'PoseError') return 'BAD_MODEL_PHOTO';
  if (name === 'ImageLoadError' || name === 'InputValidationError') return 'BAD_IMAGE';
  return 'AI_FAILED';
}
