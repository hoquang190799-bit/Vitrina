/* =============================================================
 * npm run presets:models
 * -------------------------------------------------------------
 * Creates the catalog model photos with Google Gemini (if configured)
 * or FASHN "model-create"
 * (AI-generated people, so no real person's likeness is used).
 *
 * • Reads the list from shared/preset-models.json
 * • Generates every model that is not "ready" yet
 * • Saves public/presets/models/<id>.jpg and sets "ready": true
 *
 * Needs in .env ONE of: NUXT_GOOGLE_CLOUD_CREDENTIALS (Vertex AI), NUXT_GEMINI_API_KEY,
 * or NUXT_FASHN_API_KEY. Cost: about US$0.04 (Gemini) or 3 FASHN credits per model.
 * Options:  --only=valentina,matias   --force (regenerate ready ones too)
 * ============================================================= */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { PhotonImage } from '@cf-wasm/photon/node';

const ROOT = path.resolve(import.meta.dirname, '..');
const LIST = path.join(ROOT, 'shared', 'preset-models.json');
const OUT_DIR = path.join(ROOT, 'public', 'presets', 'models');
const API = 'https://api.fashn.ai/v1';
const KEY = process.env.NUXT_FASHN_API_KEY || process.env.FASHN_API_KEY;

const args = process.argv.slice(2);
const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const force = args.includes('--force');

const SA_RAW = process.env.NUXT_GOOGLE_CLOUD_CREDENTIALS || process.env.GOOGLE_CLOUD_CREDENTIALS;
const GEMINI_KEY = process.env.NUXT_GEMINI_API_KEY || process.env.GEMINI_API_KEY;
// First entry of NUXT_GEMINI_IMAGE_MODEL ('model@location,...'): the best model.
const [GEMINI_MODEL, MODEL_LOCATION] = (process.env.NUXT_GEMINI_IMAGE_MODEL || 'gemini-3.1-flash-image@global').split(',')[0].trim().split('@');
const LOCATION = MODEL_LOCATION || process.env.NUXT_GOOGLE_CLOUD_LOCATION || 'global';
const SA = SA_RAW ? JSON.parse(SA_RAW) : null;
const useGemini = Boolean(SA || GEMINI_KEY);

if (!useGemini && !KEY) {
  console.error('Missing NUXT_GOOGLE_CLOUD_CREDENTIALS, NUXT_GEMINI_API_KEY or NUXT_FASHN_API_KEY in .env');
  process.exit(1);
}
console.log(useGemini ? `Using Gemini (${GEMINI_MODEL}, ${SA ? 'Vertex AI' : 'AI Studio key'})` : 'Using FASHN');

async function googleToken() {
  const now = Math.floor(Date.now() / 1000);
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${enc({ alg: 'RS256', typ: 'JWT' })}.${enc({ iss: SA.client_email, scope: 'https://www.googleapis.com/auth/cloud-platform', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`;
  const sig = crypto.createSign('RSA-SHA256').update(unsigned).sign(SA.private_key).toString('base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${sig}` }),
  });
  const data = await res.json();
  if (!data.access_token) throw new Error(`Google login failed: ${JSON.stringify(data)}`);
  return data.access_token;
}

/** Retries Google's 429 "Resource exhausted" (common on new accounts) with growing waits. */
async function createModelGemini(prompt) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await createModelGeminiOnce(prompt);
    } catch (err) {
      if (!String(err.message).includes(' 429') || attempt >= 6) throw err;
      const wait = 10 * attempt;
      process.stdout.write(`(busy, retry in ${wait}s) `);
      await sleep(wait * 1000);
    }
  }
}

async function createModelGeminiOnce(prompt) {
  const host = LOCATION === 'global' ? 'aiplatform.googleapis.com' : `${LOCATION}-aiplatform.googleapis.com`;
  const url = SA
    ? `https://${host}/v1/projects/${SA.project_id}/locations/${LOCATION}/publishers/google/models/${GEMINI_MODEL}:generateContent`
    : `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
  const h = { 'content-type': 'application/json', ...(SA ? { authorization: `Bearer ${await googleToken()}` } : { 'x-goog-api-key': GEMINI_KEY }) };
  const res = await fetch(url, {
    method: 'POST',
    headers: h,
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: `Photorealistic ${prompt}. Fictional person, professional catalog photo, sharp focus, no text, no watermark.` }] }],
      generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '3:4' } },
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${data?.error?.message}`);
  const part = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  if (!part) throw new Error(`no image (${data?.candidates?.[0]?.finishReason || data?.promptFeedback?.blockReason})`);
  // Gemini usually returns PNG: save as a real JPEG (the site expects <id>.jpg).
  const img = PhotonImage.new_from_byteslice(Buffer.from(part.inlineData.data, 'base64'));
  const jpeg = Buffer.from(img.get_bytes_jpeg(90));
  img.free();
  return jpeg;
}

const headers = { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function createModel(prompt) {
  const res = await fetch(`${API}/run`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model_name: 'model-create',
      inputs: {
        prompt,
        aspect_ratio: '3:4',
        resolution: '1k',
        generation_mode: 'quality',
        num_images: 1,
        output_format: 'jpeg',
      },
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.id) throw new Error(`run failed (${res.status}): ${JSON.stringify(data)}`);

  for (let i = 0; i < 60; i++) {
    await sleep(4000);
    const status = await (await fetch(`${API}/status/${data.id}`, { headers })).json();
    if (status.status === 'completed') return status.output[0];
    if (status.status === 'failed') throw new Error(`generation failed: ${JSON.stringify(status.error)}`);
  }
  throw new Error('timed out');
}

const models = JSON.parse(fs.readFileSync(LIST, 'utf8'));
fs.mkdirSync(OUT_DIR, { recursive: true });

for (const model of models) {
  if (only && !only.includes(model.id)) continue;
  if (model.ready && !force) {
    console.log(`✓ ${model.id} already ready (use --force to regenerate)`);
    continue;
  }
  process.stdout.write(`… ${model.id} (${model.name}) `);
  try {
    const bytes = useGemini
      ? await createModelGemini(model.prompt)
      : Buffer.from(await (await fetch(await createModel(model.prompt))).arrayBuffer());
    fs.writeFileSync(path.join(OUT_DIR, `${model.id}.jpg`), bytes);
    model.ready = true;
    if (useGemini) await sleep(4000); // be gentle with Google's rate limit
    fs.writeFileSync(LIST, JSON.stringify(models, null, 2) + '\n'); // save progress after each model
    console.log(`→ saved (${Math.round(bytes.length / 1024)} KB)`);
  } catch (err) {
    console.log(`✗ ${err.message}`);
  }
}

console.log('\nDone. Review the photos in public/presets/models/, then build & deploy.');
console.log('Not happy with one? Edit its prompt in shared/preset-models.json and run:');
console.log('  npm run presets:models -- --only=<id> --force');
