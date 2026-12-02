/* =============================================================
 * npm run presets:models
 * -------------------------------------------------------------
 * Creates the catalog model photos with FASHN "model-create"
 * (AI-generated people, so no real person's likeness is used).
 *
 * • Reads the list from shared/preset-models.json
 * • Generates every model that is not "ready" yet
 * • Saves public/presets/models/<id>.jpg and sets "ready": true
 *
 * Needs NUXT_FASHN_API_KEY (or FASHN_API_KEY) in .env.
 * Cost: about 3 FASHN credits per model (quality mode, 1k).
 * Options:  --only=valentina,matias   --force (regenerate ready ones too)
 * ============================================================= */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const LIST = path.join(ROOT, 'shared', 'preset-models.json');
const OUT_DIR = path.join(ROOT, 'public', 'presets', 'models');
const API = 'https://api.fashn.ai/v1';
const KEY = process.env.NUXT_FASHN_API_KEY || process.env.FASHN_API_KEY;

const args = process.argv.slice(2);
const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const force = args.includes('--force');

if (!KEY) {
  console.error('Missing NUXT_FASHN_API_KEY in .env');
  process.exit(1);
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
    const url = await createModel(model.prompt);
    const bytes = Buffer.from(await (await fetch(url)).arrayBuffer());
    fs.writeFileSync(path.join(OUT_DIR, `${model.id}.jpg`), bytes);
    model.ready = true;
    fs.writeFileSync(LIST, JSON.stringify(models, null, 2) + '\n'); // save progress after each model
    console.log(`→ saved (${Math.round(bytes.length / 1024)} KB)`);
  } catch (err) {
    console.log(`✗ ${err.message}`);
  }
}

console.log('\nDone. Review the photos in public/presets/models/, then build & deploy.');
console.log('Not happy with one? Edit its prompt in shared/preset-models.json and run:');
console.log('  npm run presets:models -- --only=<id> --force');
