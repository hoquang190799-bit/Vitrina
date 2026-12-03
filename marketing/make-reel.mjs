import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import ffmpeg from 'ffmpeg-static';
const V = process.argv[2];
process.chdir(V);
const FPS = 30;
const BRAND = '0xC2410C', SAND = '0xF7F1EA', INK = '0x1C1917';
const run = (args) => execFileSync(ffmpeg, ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });

// text helper: centered line
const line = (t, y, size, color = INK) =>
  `drawtext=fontfile=font.ttf:text='${t}':fontsize=${size}:fontcolor=${color}:x=(w-text_w)/2:y=${y}`;
const chip = (t, y, bg = BRAND) =>
  `drawtext=fontfile=font.ttf:text='${t}':fontsize=40:fontcolor=white:box=1:boxcolor=${bg}:boxborderw=22:x=(w-text_w)/2:y=${y}`;

/** Photo scene: slow zoom on a 4:5 photo, text above. */
function photoScene(out, img, dur, texts, { chipText, zoomIn = true } = {}) {
  const frames = Math.round(dur * FPS);
  const z = zoomIn ? `min(1+0.0009*on,1.12)` : `max(1.12-0.0009*on,1)`;
  const filter = [
    `[1:v]scale=2160:2700:force_original_aspect_ratio=increase,crop=2160:2700,zoompan=z='${z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1080x1350:fps=${FPS}[ph]`,
    `[0:v][ph]overlay=0:330:shortest=1,${texts.join(',')}${chipText ? ',' + chip(chipText, 1560) : ''},fade=t=in:st=0:d=0.2,fade=t=out:st=${dur - 0.2}:d=0.2[v]`,
  ].join(';');
  run(['-f', 'lavfi', '-i', `color=c=${SAND}:s=1080x1920:r=${FPS}:d=${dur}`, '-loop', '1', '-i', img, '-filter_complex', filter, '-map', '[v]', '-t', String(dur), '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', out]);
}

/** Text card scene. */
function cardScene(out, dur, texts, bg) {
  run(['-f', 'lavfi', '-i', `color=c=${bg}:s=1080x1920:r=${FPS}:d=${dur}`, '-vf', `${texts.join(',')},fade=t=in:st=0:d=0.2,fade=t=out:st=${dur - 0.2}:d=0.2`, '-t', String(dur), '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '18', out]);
}

const parts = [];
const add = (name, fn) => { fn(name); parts.push(name); };

// 1. Hook + BEFORE
add('s1.mp4', (o) => photoScene(o, 'before.png', 2.6, [line('¿Vendes ropa', 110, 92), line('por Instagram?', 215, 92, BRAND)], { chipText: 'ANTES · foto con el celular' }));
// 2. AFTER (catalog model, same person, 3 poses)
const after = ['chain-preset-0.jpg', 'chain-preset-1.jpg', 'chain-preset-2.jpg', 'chain-ai-2.jpg', 'chain-ai-1.jpg'];
after.forEach((img, i) => add(`a${i}.mp4`, (o) => photoScene(o, img, 1.35, [line('Así queda', 110, 92), line('en 20 segundos', 215, 92, BRAND)], { chipText: 'DESPUÉS · con modelo y fondo', zoomIn: i % 2 === 0 })));
// 3. Benefits
add('s3.mp4', (o) => cardScene(o, 2.4, [
  line('Sin fotógrafo.', 640, 84), line('Sin estudio.', 750, 84), line('Sin Canva.', 860, 84),
  line('Modelo + fondo + descuento', 1040, 54, BRAND), line('listo para publicar', 1110, 54, BRAND),
], SAND));
// 4. CTA
add('s4.mp4', (o) => cardScene(o, 2.8, [
  line('Pruébalo GRATIS', 700, 100, 'white'), line('3 fotos · sin tarjeta', 830, 60, 'white'),
  `drawtext=fontfile=font.ttf:text='vitrina.com.de':fontsize=72:fontcolor=${BRAND}:box=1:boxcolor=white:boxborderw=30:x=(w-text_w)/2:y=1010`,
], BRAND));

fs.writeFileSync('list.txt', parts.map((p) => `file '${p}'`).join('\n'));
run(['-f', 'concat', '-safe', '0', '-i', 'list.txt', '-c', 'copy', 'vitrina-reel.mp4']);
// silent audio track (Instagram prefers a track; add trending music in the app)
run(['-i', 'vitrina-reel.mp4', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-shortest', '-c:v', 'copy', '-c:a', 'aac', 'vitrina-reel-final.mp4']);
console.log('done');
