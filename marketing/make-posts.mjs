// Vitrina launch posts (1080x1350, Instagram/Facebook feed).
// usage: node make-posts.mjs <assetsDir: font.ttf, before.png, chain-*.jpg> <presetsDir: models/, backgrounds/> <outDir>
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [ASSETS, PRESETS, OUT] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const A = (f) => pathToFileURL(path.join(ASSETS, f)).href;
const PR = (f) => pathToFileURL(path.join(PRESETS, f)).href;

const BRAND = '#C2410C', BRAND_DARK = '#9A3412', SAND = '#FBF7F2', INK = '#1C1917', PEACH = '#FFEDD5', MUTED = '#57534E';
const ICON = `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" rx="16" fill="${BRAND}"/><path d="M18 20h28l-4 26H22z" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="M26 20a6 6 0 0 1 12 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>`;
const CHECK = (c = BRAND) => `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg>`;
const CROSS = `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="#F87171" stroke-width="2.6" stroke-linecap="round"><path d="M6 18L18 6M6 6l12 12"/></svg>`;

const BASE = `
@font-face { font-family: J; src: url('${A('font.ttf')}'); font-weight: 200 900; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { font-family: J, sans-serif; color: ${INK}; -webkit-font-smoothing: antialiased; }
svg { display: block; }
.post { position: relative; width: 1080px; height: 1350px; overflow: hidden; background: ${SAND}; }
.blob { position: absolute; border-radius: 50%; background: ${PEACH}; }
.photo { border-radius: 28px; overflow: hidden; background: #ddd; box-shadow: 0 22px 50px rgba(28,25,23,.18); }
.photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
.white { border: 8px solid #fff; }
.h1 { font-size: 82px; line-height: 1.02; font-weight: 800; letter-spacing: -3px; }
.h1 em { font-style: normal; color: ${BRAND}; }
.kicker { display: inline-block; padding: 10px 22px; border-radius: 999px; background: #fff; border: 2px solid #FED7AA; color: ${BRAND_DARK}; font-weight: 700; font-size: 26px; }
.brandbar { position: absolute; left: 80px; top: 70px; display: flex; align-items: center; gap: 14px; }
.brandbar .i { width: 56px; height: 56px; }
.brandbar .t { font-size: 38px; font-weight: 800; letter-spacing: -1px; }
.foot { position: absolute; left: 80px; right: 80px; bottom: 64px; display: flex; align-items: center; justify-content: space-between; }
.foot .url { font-size: 30px; font-weight: 700; color: ${MUTED}; }
.cta { padding: 16px 32px; border-radius: 999px; background: ${BRAND}; color: #fff; font-weight: 800; font-size: 30px; }
.label { font-size: 24px; font-weight: 700; letter-spacing: 2px; color: ${MUTED}; text-transform: uppercase; }
`;
const brandbar = (dark = false) =>
  `<div class="brandbar"><div class="i">${ICON}</div><div class="t" style="color:${dark ? '#fff' : INK}">Vitrina</div></div>`;
const foot = (cta = 'Prueba gratis', dark = false) =>
  `<div class="foot"><div class="url" style="color:${dark ? '#D6D3D1' : MUTED}">vitrina.com.de</div><div class="cta">${cta}</div></div>`;

const posts = [];
const add = (file, body) => posts.push({ file, body });

/* 02 · The problem */
add('post-02-problema.png', `
<div class="post" style="background:${INK};color:#fff">
  ${brandbar(true)}
  <div style="position:absolute;left:80px;top:210px;right:80px">
    <div class="h1" style="color:#fff">¿Fotos para tu<br>tienda de ropa?</div>
    <div style="margin-top:70px;display:flex;flex-direction:column;gap:34px;font-size:44px;font-weight:600">
      <div style="display:flex;gap:22px;align-items:center">${CROSS}<span>Fotógrafo + modelo + estudio</span></div>
      <div style="display:flex;gap:22px;align-items:center">${CROSS}<span>Días de espera</span></div>
      <div style="display:flex;gap:22px;align-items:center">${CROSS}<span>Otra vez cada temporada</span></div>
      <div style="display:flex;gap:22px;align-items:center">${CROSS}<span>Fotos en la cama… que no venden</span></div>
    </div>
    <div style="margin-top:90px;padding:40px 44px;border-radius:32px;background:${BRAND}">
      <div style="font-size:34px;font-weight:700;opacity:.9">Con Vitrina</div>
      <div style="margin-top:8px;font-size:58px;font-weight:800;letter-spacing:-1.5px;line-height:1.08">3 fotos con modelo<br>en 1 minuto</div>
    </div>
  </div>
  ${foot('Prueba gratis', true)}
</div>`);

/* 03 · How it works */
const step = (n, title, text, img, extra = '') => `
  <div style="display:flex;gap:36px;align-items:center">
    <div class="photo" style="width:200px;height:250px;flex:none;${extra}"><img src="${img}"></div>
    <div>
      <div style="width:64px;height:64px;border-radius:50%;background:${BRAND};color:#fff;font-size:34px;font-weight:800;display:flex;align-items:center;justify-content:center">${n}</div>
      <div style="margin-top:16px;font-size:48px;font-weight:800;letter-spacing:-1px">${title}</div>
      <div style="margin-top:8px;font-size:30px;color:${MUTED};line-height:1.3">${text}</div>
    </div>
  </div>`;
add('post-03-como-funciona.png', `
<div class="post">
  <div class="blob" style="right:-220px;top:-220px;width:700px;height:700px"></div>
  ${brandbar()}
  <div style="position:absolute;left:80px;top:170px"><div class="h1" style="font-size:72px">Así de fácil <em>✦</em></div></div>
  <div style="position:absolute;left:80px;right:80px;top:290px;display:flex;flex-direction:column;gap:30px">
    ${step(1, 'Sube tu prenda', 'Una foto con el celular:<br>en percha, cama o maniquí.', A('before.png'))}
    ${step(2, 'Elige modelo y fondo', 'Mujer, hombre, curvy…<br>estudio o calle.', PR('models/valentina.jpg'))}
    ${step(3, 'Descarga y publica', '3 fotos listas para<br>Instagram y tu tienda.', A('chain-preset-0.jpg'))}
  </div>
  ${foot('Sin escribir prompts')}
</div>`);

/* 04 · Examples: 1 garment → 3 photos */
add('post-04-ejemplos.png', `
<div class="post">
  ${brandbar()}
  <div style="position:absolute;left:80px;top:170px"><div class="h1">1 prenda <em>→</em> 3 fotos</div></div>
  <div style="position:absolute;left:80px;top:300px;display:flex;align-items:center;gap:20px">
    <div class="photo" style="width:150px;height:190px"><img src="${A('before.png')}"></div>
    <div style="font-size:28px;font-weight:600;color:${MUTED};line-height:1.3">Tu foto de celular…<br><b style="color:${INK}">y esto es lo que recibes:</b></div>
  </div>
  <div class="photo white" style="position:absolute;left:60px;top:560px;width:330px;height:440px;transform:rotate(-3deg)"><img src="${A('chain-preset-1.jpg')}"></div>
  <div class="photo white" style="position:absolute;left:375px;top:530px;width:330px;height:440px;z-index:2"><img src="${A('chain-preset-2.jpg')}"></div>
  <div class="photo white" style="position:absolute;left:690px;top:560px;width:330px;height:440px;transform:rotate(3deg)"><img src="${A('chain-ai-1.jpg')}"></div>
  <div style="position:absolute;left:80px;right:80px;top:1060px;text-align:center;font-size:32px;font-weight:600;color:${MUTED}">Distintas poses · el mismo vestido · en segundos</div>
  ${foot()}
</div>`);

/* 05 · Models */
const MODELS = [
  ['valentina', 'Valentina'], ['camila', 'Camila'], ['javiera', 'Javiera'], ['francisca', 'Francisca'], ['antonia', 'Antonia'],
  ['isidora', 'Isidora'], ['carmen', 'Carmen'], ['matias', 'Matías'], ['benjamin', 'Benjamín'], ['joaquin', 'Joaquín'],
];
add('post-05-modelos.png', `
<div class="post">
  ${brandbar()}
  <div style="position:absolute;left:80px;top:170px">
    <div class="h1">Elige tu <em>modelo</em></div>
    <div style="margin-top:18px;font-size:32px;color:${MUTED};font-weight:500">Mujer, hombre, curvy, +50… modelos creadas con IA.</div>
  </div>
  <div style="position:absolute;left:70px;right:70px;top:370px;display:grid;grid-template-columns:repeat(5,1fr);gap:22px 18px">
    ${MODELS.map(([id, name]) => `
      <div>
        <div class="photo" style="height:350px;border-radius:22px;box-shadow:0 12px 26px rgba(28,25,23,.14)"><img src="${PR(`models/${id}.jpg`)}"></div>
        <div style="margin-top:10px;text-align:center;font-size:24px;font-weight:700">${name}</div>
      </div>`).join('')}
  </div>
  ${foot()}
</div>`);

/* 06 · Scenes */
const BGS = [['estudio-blanco', 'Estudio blanco'], ['estudio-beige', 'Estudio beige'], ['estudio-terracota', 'Terracota'], ['calle-santiago', 'Calle']];
add('post-06-fondos.png', `
<div class="post">
  <div class="blob" style="left:-240px;bottom:-260px;width:720px;height:720px"></div>
  ${brandbar()}
  <div style="position:absolute;left:80px;top:170px"><div class="h1">¿Estudio o <em>calle</em>?</div>
    <div style="margin-top:18px;font-size:32px;color:${MUTED};font-weight:500">La misma prenda, el ambiente que va con tu marca.</div></div>
  <div class="photo white" style="position:absolute;left:80px;top:400px;width:440px;height:580px;transform:rotate(-2deg)"><img src="${A('chain-preset-0.jpg')}"></div>
  <div class="photo white" style="position:absolute;left:560px;top:400px;width:440px;height:580px;transform:rotate(2deg)"><img src="${A('chain-ai-2.jpg')}"></div>
  <div style="position:absolute;left:80px;right:80px;top:1040px;display:flex;gap:14px;justify-content:center">
    ${BGS.map(([id, l]) => `<div style="display:flex;align-items:center;gap:10px;padding:8px 18px 8px 8px;border-radius:999px;background:#fff;border:2px solid #E7E5E4">
      <div style="width:44px;height:44px;border-radius:50%;overflow:hidden"><img src="${PR(`backgrounds/${id}.jpg`)}" style="width:100%;height:100%;object-fit:cover"></div>
      <span style="font-size:22px;font-weight:700">${l}</span></div>`).join('')}
  </div>
  ${foot()}
</div>`);

/* 07 · Discount sticker */
add('post-07-descuento.png', `
<div class="post" style="background:${BRAND}">
  <div class="photo" style="position:absolute;left:0;top:0;width:1080px;height:1350px;border-radius:0;box-shadow:none"><img src="${A('chain-ai-0.jpg')}"></div>
  <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(28,25,23,.75) 0%,rgba(28,25,23,0) 34%,rgba(28,25,23,0) 62%,rgba(28,25,23,.85) 100%)"></div>
  <div style="position:absolute;left:80px;top:90px;color:#fff">
    <div class="h1" style="color:#fff">¿Liquidación?</div>
    <div style="margin-top:12px;font-size:40px;font-weight:700">Tu % OFF en un toque</div>
  </div>
  <div style="position:absolute;left:80px;right:80px;bottom:190px;display:flex;gap:16px">
    ${['-10%', '-20%', '-30%', '-50%'].map((d, i) => `<div style="padding:14px 28px;border-radius:999px;font-size:34px;font-weight:800;${i === 1 ? 'background:#E11D48;color:#fff' : 'background:rgba(255,255,255,.92);color:' + INK}">${d}</div>`).join('')}
  </div>
  <div class="foot"><div class="url" style="color:#fff">vitrina.com.de</div><div class="cta">Prueba gratis</div></div>
</div>`);

/* 08 · Pricing */
const price = (name, amount, per, lines, hi = false) => `
  <div style="padding:30px 30px;border-radius:30px;background:#fff;${hi ? `outline:5px solid ${BRAND};` : 'border:2px solid #E7E5E4;'}position:relative">
    ${hi ? `<div style="position:absolute;top:-20px;left:30px;padding:6px 16px;border-radius:999px;background:${BRAND};color:#fff;font-size:20px;font-weight:800">Más elegido</div>` : ''}
    <div style="font-size:24px;font-weight:800;letter-spacing:1.5px;color:${MUTED};text-transform:uppercase">${name}</div>
    <div style="margin-top:6px;font-size:66px;font-weight:800;letter-spacing:-2px">${amount}<span style="font-size:26px;font-weight:700;color:${MUTED};letter-spacing:0">${per}</span></div>
    <div style="margin-top:8px;font-size:25px;line-height:1.4;color:#44403C">${lines}</div>
  </div>`;
add('post-08-precios.png', `
<div class="post">
  ${brandbar()}
  <div style="position:absolute;left:80px;top:170px"><div class="h1">Precios <em>simples</em></div>
    <div style="margin-top:14px;font-size:30px;color:${MUTED};font-weight:500">1 crédito = 3 fotos sin marca de agua</div></div>
  <div style="position:absolute;left:80px;right:80px;top:390px;display:grid;grid-template-columns:1fr 1fr;gap:28px">
    ${price('Gratis', 'US$0', '', '3 fotos para probar<br>Sin tarjeta')}
    ${price('Inicial', 'US$9', '', '8 créditos = 24 fotos<br>Pago único')}
    ${price('Tienda', 'US$19', '/mes', '20 créditos = 60 fotos<br>Cancela cuando quieras', true)}
    ${price('Tienda Pro', 'US$59', '/mes', '70 créditos = 210 fotos<br>Desde US$0,28 por foto')}
  </div>
  <div style="position:absolute;left:80px;right:80px;top:1080px;text-align:center;font-size:26px;color:${MUTED}">Precios en USD, impuestos incluidos · Paga en tu moneda local</div>
  ${foot('Empieza gratis')}
</div>`);

/* 09 · FAQ */
const qa = (q, a) => `
  <div style="padding:28px 34px;border-radius:26px;background:#fff;border:2px solid #E7E5E4">
    <div style="font-size:36px;font-weight:800;letter-spacing:-.5px">${q}</div>
    <div style="margin-top:8px;font-size:29px;color:#44403C;line-height:1.35">${a}</div>
  </div>`;
add('post-09-preguntas.png', `
<div class="post">
  <div class="blob" style="right:-260px;bottom:-200px;width:700px;height:700px"></div>
  ${brandbar()}
  <div style="position:absolute;left:80px;top:170px"><div class="h1">Preguntas <em>frecuentes</em></div></div>
  <div style="position:absolute;left:80px;right:80px;top:320px;display:flex;flex-direction:column;gap:22px">
    ${qa('¿Tengo que escribir prompts?', '<b>No.</b> Subes la foto de tu prenda, eliges modelo y fondo. Listo.')}
    ${qa('¿Qué foto subo?', 'Una foto con el celular basta: en percha, sobre la cama o en maniquí.')}
    ${qa('¿Sirve para Instagram?', 'Sí. Formatos para feed y story, listos para publicar.')}
    ${qa('¿Cuánto cuesta probar?', '<b>Nada.</b> Tus primeras 3 fotos son gratis, sin tarjeta.')}
  </div>
  ${foot()}
</div>`);

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--allow-file-access-from-files'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1080, height: 1350, deviceScaleFactor: 1 });
const tmp = path.join(OUT, '_page.html');
const only = process.argv[5];
for (const p of posts) {
  if (only && !p.file.includes(only)) continue;
  fs.writeFileSync(tmp, `<!doctype html><html><head><meta charset="utf-8"><style>${BASE}</style></head><body>${p.body}</body></html>`);
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(OUT, p.file), clip: { x: 0, y: 0, width: 1080, height: 1350 } });
  console.log('ok', p.file);
}
fs.unlinkSync(tmp);
await browser.close();
