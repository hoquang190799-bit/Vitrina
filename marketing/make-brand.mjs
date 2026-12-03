// Vitrina brand kit: avatar, logos, Facebook cover, IG highlight covers, intro post.
// usage: node make-brand.mjs <assetsDir with font.ttf, before.png, chain-*.jpg> <outDir>
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [ASSETS, OUT] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const A = (f) => pathToFileURL(path.join(ASSETS, f)).href;

const BRAND = '#C2410C', BRAND_DARK = '#9A3412', SAND = '#FBF7F2', INK = '#1C1917', PEACH = '#FFEDD5';
const BAG = (stroke = '#fff', w = 5) =>
  `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><path d="M18 20h28l-4 26H22z" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round"/><path d="M26 20a6 6 0 0 1 12 0" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round"/></svg>`;
const ICON = (bg = BRAND, radius = 16) =>
  `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" rx="${radius}" fill="${bg}"/><path d="M18 20h28l-4 26H22z" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="M26 20a6 6 0 0 1 12 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>`;
// Outline icons (same set as the app)
const P = {
  sparkles: 'M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z',
  image: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z',
  tag: 'M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z',
  help: 'M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  star: 'M11.48 3.5a.56.56 0 011.04 0l2.13 5.11a.56.56 0 00.47.35l5.52.44c.5.04.7.66.32.99l-4.2 3.6a.56.56 0 00-.18.56l1.28 5.38a.56.56 0 01-.84.61l-4.73-2.89a.56.56 0 00-.59 0l-4.73 2.89a.56.56 0 01-.84-.61l1.28-5.38a.56.56 0 00-.18-.56l-4.2-3.6a.56.56 0 01.32-.99l5.52-.44a.56.56 0 00.47-.35z',
};
const OUTLINE = (d, color = '#fff', w = 1.6) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`;

const BASE = `
@font-face { font-family: J; src: url('${A('font.ttf')}'); font-weight: 200 900; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { font-family: J, sans-serif; color: ${INK}; -webkit-font-smoothing: antialiased; }
svg { display: block; }
.photo { border-radius: 28px; overflow: hidden; background: #ddd; box-shadow: 0 24px 60px rgba(28,25,23,.22); }
.photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
`;

const pages = [];
const add = (file, w, h, body, transparent = false) => pages.push({ file, w, h, body, transparent });

/* 1. Avatar (IG + FB profile). IG crops to a circle → icon kept in the center. */
add('avatar-1080.png', 1080, 1080, `
<div style="width:1080px;height:1080px;background:${BRAND};display:flex;align-items:center;justify-content:center">
  <div style="width:880px;height:880px;margin-top:-20px">${BAG('#fff', 4.6)}</div>
</div>`);

/* 2. Logos */
const wordmark = (color, iconBg) => `
<div style="display:flex;align-items:center;gap:44px;padding:60px 80px">
  <div style="width:300px;height:300px">${ICON(iconBg, 16)}</div>
  <div style="font-size:250px;font-weight:800;letter-spacing:-8px;color:${color};line-height:1">Vitrina</div>
</div>`;
add('logo-horizontal.png', 1270, 420, wordmark(INK, BRAND), true);
add('logo-horizontal-white.png', 1270, 420, wordmark('#fff', BRAND), true);
add('logo-icon-512.png', 512, 512, `<div style="width:512px;height:512px">${ICON(BRAND, 16)}</div>`, true);

/* 3. Facebook cover 1640x624 (shows as 820x312 on desktop; phones crop the sides → key content centered) */
add('facebook-cover-1640x624.png', 1640, 624, `
<div style="position:relative;width:1640px;height:624px;overflow:hidden;background:${SAND}">
  <div style="position:absolute;right:-120px;top:-260px;width:980px;height:980px;border-radius:50%;background:${PEACH}"></div>
  <div style="position:absolute;left:250px;top:120px;width:640px">
    <div style="display:inline-block;padding:10px 22px;border-radius:999px;background:#fff;border:2px solid #FED7AA;color:${BRAND_DARK};font-weight:700;font-size:24px">Para tiendas de ropa</div>
    <div style="margin-top:22px;font-size:66px;line-height:1.05;font-weight:800;letter-spacing:-2px">Fotos con modelo<br><span style="color:${BRAND}">sin estudio ni fotógrafo</span></div>
    <div style="margin-top:22px;font-size:28px;color:#57534e;font-weight:500">Sube tu prenda → 3 fotos listas en 1 minuto</div>
    <div style="margin-top:26px;display:inline-block;padding:14px 30px;border-radius:999px;background:${BRAND};color:#fff;font-weight:800;font-size:28px">vitrina.com.de</div>
  </div>
  <div class="photo" style="position:absolute;left:930px;top:110px;width:210px;height:280px;transform:rotate(-5deg);filter:saturate(.9)"><img src="${A('before.png')}"></div>
  <div style="position:absolute;left:1128px;top:218px;width:64px;height:64px;border-radius:50%;background:${BRAND};color:#fff;font-size:36px;font-weight:800;display:flex;align-items:center;justify-content:center;z-index:5;box-shadow:0 8px 20px rgba(0,0,0,.2)">→</div>
  <div class="photo" style="position:absolute;left:1180px;top:70px;width:300px;height:400px;transform:rotate(3deg);border:8px solid #fff"><img src="${A('chain-preset-0.jpg')}"></div>
  <div class="photo" style="position:absolute;left:1390px;top:250px;width:200px;height:266px;transform:rotate(-4deg);border:6px solid #fff"><img src="${A('chain-ai-1.jpg')}"></div>
</div>`);

/* 4. IG highlight covers (IG shows a circle in the middle) */
const highlights = [
  ['highlight-como-funciona.png', P.sparkles],
  ['highlight-ejemplos.png', P.image],
  ['highlight-precios.png', P.tag],
  ['highlight-preguntas.png', P.help],
  ['highlight-opiniones.png', P.star],
];
for (const [file, d] of highlights) {
  add(file, 1080, 1920, `
<div style="width:1080px;height:1920px;background:${BRAND};display:flex;align-items:center;justify-content:center">
  <div style="width:420px;height:420px">${OUTLINE(d, '#fff', 1.5)}</div>
</div>`);
}

/* 5. Intro post 1080x1350 (first post in the grid) */
add('post-01-bienvenida-1080x1350.png', 1080, 1350, `
<div style="position:relative;width:1080px;height:1350px;overflow:hidden;background:${SAND}">
  <div style="position:absolute;right:-200px;top:-200px;width:760px;height:760px;border-radius:50%;background:${PEACH}"></div>
  <div style="position:absolute;left:80px;top:80px;display:flex;align-items:center;gap:18px">
    <div style="width:72px;height:72px">${ICON(BRAND, 16)}</div>
    <div style="font-size:52px;font-weight:800;letter-spacing:-1.5px">Vitrina</div>
  </div>
  <div style="position:absolute;left:80px;top:220px;width:920px;font-size:84px;line-height:1.02;font-weight:800;letter-spacing:-3px">
    De foto de celular<br>a <span style="color:${BRAND}">foto con modelo</span>
  </div>
  <div class="photo" style="position:absolute;left:80px;top:520px;width:380px;height:500px;transform:rotate(-3deg)"><img src="${A('before.png')}"></div>
  <div style="position:absolute;left:92px;top:1040px;font-size:26px;font-weight:700;color:#78716c;letter-spacing:2px">ANTES</div>
  <div style="position:absolute;left:478px;top:720px;font-size:80px;color:${BRAND};font-weight:800">→</div>
  <div class="photo" style="position:absolute;left:580px;top:480px;width:420px;height:560px;transform:rotate(2deg);border:10px solid #fff"><img src="${A('chain-preset-0.jpg')}"></div>
  <div style="position:absolute;left:600px;top:1064px;font-size:26px;font-weight:700;color:${BRAND};letter-spacing:2px">DESPUÉS · EN 1 MINUTO</div>
  <div style="position:absolute;left:80px;right:80px;bottom:70px;display:flex;align-items:center;justify-content:space-between">
    <div style="font-size:29px;font-weight:600;color:#44403c">Sin estudio · Sin fotógrafo · Sin prompts</div>
    <div style="padding:16px 30px;border-radius:999px;background:${BRAND};color:#fff;font-weight:800;font-size:30px">Prueba gratis</div>
  </div>
</div>`);

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--allow-file-access-from-files'],
});
const page = await browser.newPage();
const tmp = path.join(OUT, '_page.html');
for (const p of pages) {
  await page.setViewport({ width: p.w, height: p.h, deviceScaleFactor: 1 });
  const bg = p.transparent ? 'transparent' : SAND;
  fs.writeFileSync(tmp, `<!doctype html><html><head><meta charset="utf-8"><style>${BASE} body{width:${p.w}px;height:${p.h}px;overflow:hidden;background:${bg}}</style></head><body>${p.body}</body></html>`);
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(OUT, p.file), omitBackground: p.transparent, clip: { x: 0, y: 0, width: p.w, height: p.h } });
  console.log('ok', p.file);
}
fs.unlinkSync(tmp);
await browser.close();
