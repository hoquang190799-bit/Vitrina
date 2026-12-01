/* =============================================================
 * server/utils/fashn.ts: FASHN AI API (https://docs.fashn.ai)
 * -------------------------------------------------------------
 * We use the "product-to-model" model: it takes ONE product photo and
 * creates a model wearing it, in the scene described by `prompt`.
 *   POST https://api.fashn.ai/v1/run      → { id }
 *   GET  https://api.fashn.ai/v1/status/:id → { status, output[], error }
 * Output URLs expire after 3 days, so we download and keep the images.
 * ============================================================= */
import type { H3Event } from 'h3';
import { MODELS, SCENES } from '#shared/catalog';
import { fail } from './auth';

const FASHN_BASE = 'https://api.fashn.ai/v1';

export function fashnApiKey(event: H3Event): string {
  return String(useRuntimeConfig(event).fashnApiKey || '').trim();
}

/** Builds the English prompt sent to the AI from the chosen model + scene. */
export function buildPrompt(modelId: string, sceneId: string): string {
  const model = MODELS.find((m) => m.id === modelId)!;
  const scene = SCENES.find((s) => s.id === sceneId)!;
  return [
    `Professional e-commerce fashion photo of ${model.prompt}, wearing the exact garment from the product image.`,
    `Setting: ${scene.prompt}.`,
    'The full garment is clearly visible, natural confident pose, true-to-product colors, fabric and fit,',
    'sharp focus, high-end catalog photography. No text, no logos added, no watermark.',
  ].join(' ');
}

/** Sends the job to FASHN and returns its prediction id. */
export async function submitProductToModel(
  event: H3Event,
  input: { productImage: string; prompt: string; numImages: number }
): Promise<string> {
  const mode = String(useRuntimeConfig(event).fashnGenerationMode || 'fast');
  try {
    const res = await $fetch<{ id?: string; error?: unknown }>(`${FASHN_BASE}/run`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${fashnApiKey(event)}` },
      body: {
        model_name: 'product-to-model',
        inputs: {
          product_image: input.productImage, // data URI (data:image/jpeg;base64,...)
          prompt: input.prompt,
          aspect_ratio: '4:5', // Instagram feed format; we also make 1:1 and 9:16 versions
          resolution: '1k',
          generation_mode: ['fast', 'balanced', 'quality'].includes(mode) ? mode : 'fast',
          num_images: input.numImages,
          output_format: 'jpeg',
          seed: Math.floor(Math.random() * 1_000_000),
        },
      },
      timeout: 60_000,
    });
    if (!res?.id) throw new Error(`No prediction id: ${JSON.stringify(res?.error)}`);
    return res.id;
  } catch (err: any) {
    const status = err?.response?.status ?? err?.statusCode;
    const apiError = err?.data?.error;
    console.error('[fashn] run failed:', status, apiError, err?.data?.message || err?.message);
    if (status === 429 && apiError === 'OutOfCredits') fail(503, 'AI_OUT_OF_CREDITS');
    if (status === 429) fail(503, 'AI_BUSY');
    if (status === 401) fail(503, 'AI_NOT_CONFIGURED');
    fail(502, 'AI_FAILED');
  }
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
  if (name === 'ImageLoadError' || name === 'InputValidationError') return 'BAD_IMAGE';
  return 'AI_FAILED';
}
