// Vitrina ad v2 (9:16): problem → pain → solution (real app screen) → CTA.
// usage: node make-v2.mjs <workDir with font.ttf, before.png, chain-*.jpg> <recDir with frames.txt + marks.json>
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import ffmpeg from 'ffmpeg-static';

const [W, REC] = process.argv.slice(2);
process.chdir(W);
const FPS = 30;
const BRAND = '0xC2410C', SAND = '0xF7F1EA', INK = '0x1C1917';
const run = (args) => execFileSync(ffmpeg, ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
const enc = ['-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-r', String(FPS)];

const line = (t, y, size, color = INK, extra = '') =>
  `drawtext=fontfile=font.ttf:text='${t}':fontsize=${size}:fontcolor=${color}:x=(w-text_w)/2:y=${y}${extra}`;
const chip = (t, y, bg = BRAND, size = 42) =>
  `drawtext=fontfile=font.ttf:text='${t}':fontsize=${size}:fontcolor=white:box=1:boxcolor=${bg}:boxborderw=24:x=(w-text_w)/2:y=${y}`;
const fades = (dur) => `fade=t=in:st=0:d=0.15,fade=t=out:st=${(dur - 0.15).toFixed(2)}:d=0.15`;

const parts = [];

/* ---- 1. Screen recording → constant 30 fps clip ---- */
run(['-f', 'concat', '-safe', '0', '-i', path.join(REC, 'frames.txt'), '-vf', `fps=${FPS},scale=780:1688`, ...enc, 'screen.mp4']);
const marks = JSON.parse(fs.readFileSync(path.join(REC, 'marks.json'), 'utf8'));

/* ---- Scene helpers ---- */
// Text over a darkened photo (problem / pain).
function photoText(out, img, dur, texts, darkness = 0.55) {
  const frames = Math.round(dur * FPS);
  run([
    '-loop', '1', '-i', img,
    '-filter_complex',
    `[0:v]scale=2160:3840:force_original_aspect_ratio=increase,crop=2160:3840,zoompan=z='min(1+0.0012*on,1.15)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1080x1920:fps=${FPS},` +
      `drawbox=x=0:y=0:w=iw:h=ih:color=black@${darkness}:t=fill,${texts.join(',')},${fades(dur)}[v]`,
    '-map', '[v]', '-t', String(dur), ...enc, out,
  ]);
  parts.push(out);
}

// Phone with a piece of the screen recording + caption above.
function phone(out, from, to, speed, captionTop, captionMain) {
  const dur = +((to - from) / speed).toFixed(2);
  run([
    '-f', 'lavfi', '-i', `color=c=${SAND}:s=1080x1920:r=${FPS}:d=${dur}`,
    '-i', 'screen.mp4',
    '-filter_complex',
    `[1:v]trim=start=${from}:end=${to},setpts=(PTS-STARTPTS)/${speed},scale=638:1380,pad=666:1408:14:14:color=${INK}[ph];` +
      `[0:v][ph]overlay=207:345:shortest=1,` +
      `${line(captionTop, 70, 46, BRAND)},${line(captionMain, 140, 76)},${fades(dur)}[v]`,
    '-map', '[v]', '-t', String(dur), ...enc, out,
  ]);
  parts.push(out);
}

function card(out, dur, texts, bg) {
  run(['-f', 'lavfi', '-i', `color=c=${bg}:s=1080x1920:r=${FPS}:d=${dur}`, '-vf', `${texts.join(',')},${fades(dur)}`, '-t', String(dur), ...enc, out]);
  parts.push(out);
}

/* ---- Story ---- */
// PROBLEM
card('p1.mp4', 1.9, [
  line('¿Tienes una', 760, 104, 'white'), line('tienda de ropa?', 880, 104, BRAND),
], INK);
card('p2.mp4', 2.4, [
  line('Fotógrafo + modelo + estudio', 700, 64, 'white'),
  chip('= caro y tarda días', 820, BRAND, 64),
], INK);
// PAIN
photoText('p3.mp4', 'before.png', 2.2, [
  line('Y con fotos así...', 1500, 80, 'white'), line('nadie compra.', 1600, 80, 'white'),
], 0.25);
// SOLUTION: the real app
phone('s1.mp4', marks.start - 0.3, marks.uploaded, 1.6, 'CON VITRINA', '1. Sube tu prenda');
phone('s2.mp4', marks.uploaded, marks.background, 1.6, 'CON VITRINA', '2. Elige modelo y fondo');
phone('s3.mp4', marks.background, marks.generate + 1.4, 1.6, 'CON VITRINA', '3. ¿Descuento? Un toque');
phone('s4.mp4', marks.generate + 1.4, marks.generate + 4.4, 1.2, 'SIN ESCRIBIR PROMPTS', 'La IA hace el resto');
phone('s5.mp4', marks.results + 0.2, marks.end - 0.3, 1.5, 'EN SEGUNDOS', 'Listo para vender');
// PROOF
photoText('r1.mp4', 'chain-preset-2.jpg', 1.6, [chip('Tu prenda. Tu modelo. Tu descuento.', 1620, BRAND, 46)], 0);
// CTA
card('cta.mp4', 2.8, [
  line('Pruébalo GRATIS', 700, 104, 'white'),
  line('3 fotos · sin tarjeta', 835, 60, 'white'),
  `drawtext=fontfile=font.ttf:text='vitrina.com.de':fontsize=76:fontcolor=${BRAND}:box=1:boxcolor=white:boxborderw=32:x=(w-text_w)/2:y=1010`,
], BRAND);

fs.writeFileSync('list-v2.txt', parts.map((p) => `file '${p}'`).join('\n'));
run(['-f', 'concat', '-safe', '0', '-i', 'list-v2.txt', '-c', 'copy', 'v2-noaudio.mp4']);
run(['-i', 'v2-noaudio.mp4', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-shortest', '-c:v', 'copy', '-c:a', 'aac', 'vitrina-reel-v2.mp4']);
console.log('done', parts.length, 'scenes');
