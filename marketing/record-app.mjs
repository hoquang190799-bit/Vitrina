// Records the real studio flow on an iPhone-sized screen (headless Chrome).
// usage: node record.mjs <outDir> <garment.png> <dataDir of the app>
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import ffmpegPath from 'ffmpeg-static';

const [OUT, GARMENT, DATA] = process.argv.slice(2);
const B = 'http://localhost:3999';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--hide-scrollbars'],
});
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
await page.goto(B + '/', { waitUntil: 'networkidle2' });

// Test account with paid credits (so the photos have no "MUESTRA" watermark).
const email = `rec${Date.now()}@test.dev`;
await page.evaluate(async (email) => {
  await fetch('/api/auth/password/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'secreto123', confirm: 'secreto123' }),
  });
}, email);
const accFile = path.join(DATA, 'accounts', email);
const acc = JSON.parse(fs.readFileSync(accFile, 'utf8'));
acc.credits = 5;
acc.freeGenerationUsed = true;
fs.writeFileSync(accFile, JSON.stringify(acc));

await page.goto(B + '/studio', { waitUntil: 'networkidle2' });
await sleep(1500);
await page.addStyleTag({
  content: `.tap-dot{position:fixed;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(194,65,12,.35);border:3px solid rgba(194,65,12,.9);pointer-events:none;z-index:99999;animation:tap .5s ease-out forwards}@keyframes tap{from{transform:scale(.4);opacity:1}to{transform:scale(1.3);opacity:0}}`,
});

async function tap(handle) {
  await handle.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  await sleep(800);
  const box = await handle.boundingBox();
  await page.evaluate(
    (x, y) => {
      const d = document.createElement('div');
      d.className = 'tap-dot';
      d.style.left = x + 'px';
      d.style.top = y + 'px';
      document.body.appendChild(d);
      setTimeout(() => d.remove(), 600);
    },
    box.x + box.width / 2,
    box.y + box.height / 2
  );
  await sleep(250);
  await handle.click();
}
const findButton = async (fn) => (await page.evaluateHandle(fn)).asElement();

const t0 = Date.now(); // marks are seconds after recording start
const marks = {};
const mark = (k) => (marks[k] = +((Date.now() - t0) / 1000).toFixed(2));
// Sharp capture: every changed frame at device resolution (780x1688), with its timestamp.
const cdp = await page.createCDPSession();
const framesDir = path.join(OUT, 'frames');
fs.mkdirSync(framesDir, { recursive: true });
const frames = [];
cdp.on('Page.screencastFrame', async (f) => {
  const file = `f${String(frames.length).padStart(5, '0')}.jpg`;
  fs.writeFileSync(path.join(framesDir, file), Buffer.from(f.data, 'base64'));
  frames.push({ file, t: f.metadata.timestamp });
  await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
});
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 780, maxHeight: 1688, everyNthFrame: 1 });
const recorder = { stop: async () => {
  await cdp.send('Page.stopScreencast');
  // ffmpeg concat list: each frame shown until the next one
  const lines = frames.map((fr, i) => `file 'frames/${fr.file}'\nduration ${((frames[i + 1]?.t ?? fr.t + 0.5) - fr.t).toFixed(3)}`);
  fs.writeFileSync(path.join(OUT, 'frames.txt'), lines.join('\n') + `\nfile 'frames/${frames.at(-1).file}'\n`);
  fs.writeFileSync(path.join(OUT, 'frames.json'), JSON.stringify({ first: frames[0]?.t, count: frames.length }));
} };
await sleep(1500);
mark('start');

// 1. Upload the garment photo
const uploadBox = await findButton(() => [...document.querySelectorAll('button')].find((b) => /Toca para subir/i.test(b.textContent)));
if (uploadBox) await tap(uploadBox);
await (await page.$('input[type=file]')).uploadFile(GARMENT);
await sleep(2500);
mark('uploaded');

// 2. Catalog model + 3. background + 4. discount
await tap(await findButton(() => [...document.querySelectorAll('button')].find((b) => b.querySelector('img[src*="valentina"]'))));
await sleep(1400);
mark('model');
await tap(await findButton(() => [...document.querySelectorAll('button')].find((b) => b.querySelector('img[src*="estudio-beige"]'))));
await sleep(1400);
mark('background');
const d20 = await findButton(() => [...document.querySelectorAll('button')].find((b) => /^-?20\s?%/.test(b.textContent.trim())));
if (d20) {
  await tap(d20);
  await sleep(1300);
}
mark('discount');

// 5. Generate
await tap(await findButton(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Crear 3 fotos'))));
mark('generate');
await page.waitForFunction(() => document.querySelectorAll('img[src*="/api/images/"]').length >= 3, { timeout: 180000 });
mark('results');
await sleep(2000);
await page.evaluate(() => document.querySelector('img[src*="/api/images/"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
await sleep(3500);
await page.evaluate(() => window.scrollBy({ top: 450, behavior: 'smooth' }));
await sleep(3000);
mark('end');

await recorder.stop();
fs.writeFileSync(path.join(OUT, 'marks.json'), JSON.stringify(marks, null, 1));
await page.screenshot({ path: path.join(OUT, 'last.png') });
await browser.close();
console.log(marks);
