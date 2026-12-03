/* =============================================================
 * server/utils/gemini.ts: Google Gemini image model ("Nano Banana")
 * -------------------------------------------------------------
 * One request = one photo. We send the garment photo, the model photo
 * (if any) and the background photo together with a prompt; Gemini returns
 * the finished photo in one step (no try-on + cut-out + compositing).
 *
 * Two ways to connect (set ONE):
 *   A) Vertex AI on Google Cloud (uses Google Cloud credits, incl. the free trial)
 *      NUXT_GOOGLE_CLOUD_CREDENTIALS = the service account JSON key (whole file, one line)
 *      NUXT_GOOGLE_CLOUD_LOCATION    = global (default)
 *   B) Gemini API key from Google AI Studio (NOT paid by free-trial credits)
 *      NUXT_GEMINI_API_KEY
 * NUXT_GEMINI_IMAGE_MODEL = models to try in order, "model@location", comma separated.
 *   Default: Nano Banana 2 (only on 'global', often busy) → 2.5 Flash Image in us-central1.
 *   A model without @location uses NUXT_GOOGLE_CLOUD_LOCATION.
 * ============================================================= */
import type { H3Event } from 'h3';

interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

export interface GeminiTarget {
  model: string;
  location: string;
}

export const DEFAULT_MODELS = 'gemini-3.1-flash-image@global,gemini-2.5-flash-image@us-central1';

function parseTargets(list: string, defaultLocation: string): GeminiTarget[] {
  const targets = list
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const [model, location] = s.split('@');
      return { model: model!.trim(), location: (location || defaultLocation).trim() };
    });
  return targets.length ? targets : parseTargets(DEFAULT_MODELS, defaultLocation);
}

export function geminiConfig(event: H3Event) {
  const c = useRuntimeConfig(event);
  let sa: ServiceAccount | null = null;
  // Nuxt already turns a JSON env value into an object; a plain string is parsed here.
  const raw: unknown = c.googleCloudCredentials;
  if (raw && (typeof raw === 'object' || String(raw).trim())) {
    try {
      const parsed: any = typeof raw === 'object' ? raw : JSON.parse(String(raw));
      if (parsed.project_id && parsed.client_email && parsed.private_key) sa = parsed;
      else console.error('[gemini] NUXT_GOOGLE_CLOUD_CREDENTIALS is not a service account key');
    } catch {
      console.error('[gemini] NUXT_GOOGLE_CLOUD_CREDENTIALS is not valid JSON');
    }
  }
  return {
    serviceAccount: sa,
    apiKey: String(c.geminiApiKey || '').trim(),
    targets: parseTargets(String(c.geminiImageModel || DEFAULT_MODELS), String(c.googleCloudLocation || 'global')),
  };
}

export function geminiEnabled(event: H3Event): boolean {
  const c = geminiConfig(event);
  return Boolean(c.serviceAccount || c.apiKey);
}

/* ---------- Vertex AI login: service account → short-lived access token ---------- */
let cachedToken: { email: string; token: string; expiresAt: number } | null = null;

const b64url = (data: ArrayBuffer | Uint8Array | string) =>
  Buffer.from(typeof data === 'string' ? data : new Uint8Array(data as ArrayBuffer)).toString('base64url');

async function accessToken(sa: ServiceAccount): Promise<string> {
  if (cachedToken && cachedToken.email === sa.client_email && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.token;

  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/cloud-platform',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  )}`;
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const key = await crypto.subtle.importKey(
    'pkcs8',
    Buffer.from(pem, 'base64'),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));

  const res = await $fetch<{ access_token: string; expires_in: number }>('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${b64url(signature)}`,
    }),
  });
  cachedToken = { email: sa.client_email, token: res.access_token, expiresAt: Date.now() + res.expires_in * 1000 };
  return res.access_token;
}

/* ---------- Image generation ---------- */
export class GeminiError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

function mimeOf(b: Uint8Array): string {
  if (b[0] === 0x89 && b[1] === 0x50) return 'image/png';
  if (b[0] === 0x52 && b[1] === 0x49) return 'image/webp';
  return 'image/jpeg';
}

/**
 * Generates ONE photo. `images` are sent in order after the prompt
 * (the prompt says which image is which). Throws GeminiError with one of
 * our error codes: AI_MODERATION, AI_BUSY, AI_OUT_OF_CREDITS, AI_NOT_CONFIGURED, AI_FAILED.
 */
export async function generateImage(
  event: H3Event,
  input: { prompt: string; images: Uint8Array[]; aspectRatio?: string },
  target?: GeminiTarget
): Promise<Uint8Array> {
  const c = geminiConfig(event);
  if (!c.serviceAccount && !c.apiKey) throw new GeminiError('AI_NOT_CONFIGURED', 'no Google credentials');
  const { model, location } = target ?? c.targets[0]!;

  const body = {
    contents: [
      {
        role: 'user',
        parts: [
          { text: input.prompt },
          ...input.images.map((img) => ({ inlineData: { mimeType: mimeOf(img), data: Buffer.from(img).toString('base64') } })),
        ],
      },
    ],
    generationConfig: {
      responseModalities: ['IMAGE'],
      imageConfig: { aspectRatio: input.aspectRatio ?? '3:4' },
    },
  };

  let url: string;
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (c.serviceAccount) {
    const host = location === 'global' ? 'aiplatform.googleapis.com' : `${location}-aiplatform.googleapis.com`;
    url = `https://${host}/v1/projects/${c.serviceAccount.project_id}/locations/${location}/publishers/google/models/${model}:generateContent`;
    try {
      headers.authorization = `Bearer ${await accessToken(c.serviceAccount)}`;
    } catch (err: any) {
      console.error('[gemini] Google login failed:', err?.data?.error_description || err?.message);
      throw new GeminiError('AI_NOT_CONFIGURED', 'service account login failed');
    }
  } else {
    url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    headers['x-goog-api-key'] = c.apiKey;
  }

  const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
  const data: any = await res.json().catch(() => ({}));

  if (!res.ok) {
    const msg = String(data?.error?.message || res.statusText);
    console.warn(`[gemini] HTTP ${res.status}:`, msg);
    if (res.status === 429) throw new GeminiError('AI_BUSY', msg);
    if (res.status === 401 || res.status === 403 || res.status === 404) throw new GeminiError('AI_NOT_CONFIGURED', msg);
    if (/billing|credit|quota exceeded/i.test(msg)) throw new GeminiError('AI_OUT_OF_CREDITS', msg);
    if (/safety|blocked|prohibited/i.test(msg)) throw new GeminiError('AI_MODERATION', msg);
    if (res.status >= 500) throw new GeminiError('AI_BUSY', msg);
    throw new GeminiError('AI_FAILED', msg);
  }

  if (data?.promptFeedback?.blockReason) throw new GeminiError('AI_MODERATION', String(data.promptFeedback.blockReason));
  const candidate = data?.candidates?.[0];
  const part = candidate?.content?.parts?.find((p: any) => p.inlineData?.data || p.inline_data?.data);
  const b64 = part?.inlineData?.data ?? part?.inline_data?.data;
  if (!b64) {
    const reason = String(candidate?.finishReason || 'NO_IMAGE');
    console.warn('[gemini] no image returned:', reason);
    if (/SAFETY|PROHIBITED|BLOCK|RECITATION|SPII/i.test(reason)) throw new GeminiError('AI_MODERATION', reason);
    throw new GeminiError('AI_FAILED', reason);
  }
  return new Uint8Array(Buffer.from(b64, 'base64'));
}

/* ---------- Prompt ---------- */
/** 3 different poses so the 3 photos of one generation are not copies of each other. */
export const GEMINI_POSES = [
  'standing facing the camera, full body from head to shoes, relaxed natural pose, arms loose',
  'body turned three-quarters to the camera, one hand on the hip, full body from head to shoes',
  'natural mid-step walking pose looking slightly away from the camera, three-quarter shot from the knees up',
];

export function buildGeminiPrompt(opts: {
  modelPhoto: boolean; // true = image 2 is the person to use
  modelDescription?: string; // AI model (no photo)
  backgroundHint?: string; // preset description (optional)
  pose: string;
}): string {
  const bgIndex = opts.modelPhoto ? 3 : 2;
  return [
    'Create ONE photorealistic, high-end e-commerce fashion photo for an online clothing store.',
    'Image 1 is the PRODUCT: a clothing item photographed by a small shop (it may be on a hanger, a bed or a mannequin, with poor light).',
    'The model must wear EXACTLY this garment: same colors, pattern, print, fabric, cut, length, neckline, sleeves, buttons and details. Do not change, simplify or add logos or text to it.',
    opts.modelPhoto
      ? 'Image 2 is the MODEL: use this exact same person (same face, skin tone, hair and body shape). Dress them in the product garment; complete the rest of the outfit with simple neutral pieces that do not distract from the product.'
      : `The model is ${opts.modelDescription}. Complete the rest of the outfit with simple neutral pieces that do not distract from the product.`,
    `Image ${bgIndex} is the LOCATION: place the model naturally inside this exact scene, matching its lighting, perspective, colors and shadows.${opts.backgroundHint ? ` (${opts.backgroundHint})` : ''}`,
    `Pose and framing: ${opts.pose}. Vertical photo, the whole garment clearly visible.`,
    'Natural anatomy and hands, realistic fabric folds and fit, sharp focus, professional catalog lighting.',
    'No text, no watermark, no logos added, no frames, no extra people.',
  ].join(' ');
}
