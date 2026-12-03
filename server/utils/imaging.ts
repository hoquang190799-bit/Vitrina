/* =============================================================
 * server/utils/imaging.ts: image work WITHOUT native modules
 * -------------------------------------------------------------
 * Runs the same on Node (dev) and Cloudflare Workers (production):
 *   • @cf-wasm/photon: decode, crop, resize, blur, composite, JPEG
 *   • @cf-wasm/resvg:  draws the text layers (discount sticker,
 *                       watermark) from SVG, with a bundled font
 *
 * • prepareUpload()   checks the shop owner's photo → data URI for FASHN
 * • renderPhoto()     final photo: format (4:5, 1:1, 9:16) + sticker + watermark
 * • makeDemoPhotos()  fake results when FASHN isn't configured
 *
 * The discount sticker is drawn by CODE, never by the AI: the numbers are
 * always correct and switching it on/off costs nothing.
 * ============================================================= */
import { Resvg } from '@cf-wasm/resvg';
import { PhotonImage, crop, resize, watermark } from '@cf-wasm/photon'; // initializes itself on import
import type { ImageFormat } from '#shared/types';
import { fail } from './auth';

const FONT_FAMILY = 'Plus Jakarta Sans';
const FONT_FILE = 'fonts/PlusJakartaSans-ExtraBold.ttf'; // server/assets/fonts (bundled with the server)
const TRIANGLE = 2; // photon SamplingFilter.Triangle: fast + smooth
const GAUSSIAN = 4; // photon SamplingFilter.Gaussian: very soft (blurred background)

let fontBytes: Uint8Array | null = null;
async function getFont(): Promise<Uint8Array> {
  if (!fontBytes) {
    const raw = await useStorage('assets:server').getItemRaw(FONT_FILE);
    if (!raw) throw new Error(`Font not found: server/assets/${FONT_FILE}`);
    fontBytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw as ArrayBuffer);
  }
  return fontBytes;
}

/** Renders an SVG (text/shapes, transparent background) to PNG bytes. */
async function svgToPng(svg: string): Promise<Uint8Array> {
  const resvg = await Resvg.async(svg, {
    font: { fontBuffers: [await getFont()], loadSystemFonts: false, defaultFontFamily: FONT_FAMILY },
  });
  return resvg.render().asPng();
}

/* ---------- Upload check (no re-encoding needed: the browser already shrinks photos) ---------- */
function detectImageType(b: Uint8Array): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
  return null;
}

/** Validates the photo and returns it as a data URI for FASHN. */
export function prepareUpload(input: Uint8Array): { dataUri: string; bytes: Uint8Array } {
  const type = detectImageType(input);
  if (!type) fail(400, 'BAD_IMAGE'); // e.g. HEIC the browser couldn't convert
  return { bytes: input, dataUri: `data:${type};base64,${Buffer.from(input).toString('base64')}` };
}

/* ---------- Final photo ---------- */
const SIZES: Record<ImageFormat, { width: number; height: number }> = {
  feed: { width: 1080, height: 1350 }, // 4:5 Instagram/Facebook feed
  square: { width: 1080, height: 1080 }, // 1:1 catalog, WhatsApp
  story: { width: 1080, height: 1920 }, // 9:16 Stories, Reels, WhatsApp status
};

export interface RenderOptions {
  format: ImageFormat;
  discount: number | null;
  watermarkText: string | null; // null = no watermark (paid photos)
  width?: number; // smaller preview (thumbnails)
}

const escapeXml = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Transparent layer with the watermark and/or the discount sticker. */
function overlaySvg(W: number, H: number, format: ImageFormat, discount: number | null, watermarkText: string | null): string {
  const parts: string[] = [];
  const unit = W / 1080; // everything is designed for 1080 px wide, then scaled

  if (watermarkText) {
    const rows: string[] = [];
    for (let y = -H; y < H * 2; y += 260 * unit) {
      for (let x = -W; x < W * 2; x += 572 * unit) rows.push(`<text x="${x}" y="${y}">${escapeXml(watermarkText)}</text>`);
    }
    parts.push(
      `<g transform="rotate(-30 ${W / 2} ${H / 2})" font-family="${FONT_FAMILY}" font-size="${54 * unit}" fill="#ffffff" fill-opacity="0.4" stroke="#000000" stroke-opacity="0.12" stroke-width="${1.5 * unit}">${rows.join('')}</g>`
    );
  }

  if (discount) {
    const r = 146 * unit;
    const cx = W - 44 * unit - r;
    // On Stories, keep the sticker below the top bar (profile name / progress bar).
    const cy = (format === 'story' ? H * 0.12 : 44 * unit) + r;
    parts.push(
      `<circle cx="${cx}" cy="${cy}" r="${r - 4 * unit}" fill="#E11D48" stroke="#ffffff" stroke-width="${8 * unit}"/>`,
      `<text x="${cx}" y="${cy + 6 * unit}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="${(discount >= 10 ? 88 : 96) * unit}" fill="#ffffff">-${discount}%</text>`,
      `<text x="${cx}" y="${cy + 66 * unit}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="${44 * unit}" letter-spacing="${2 * unit}" fill="#ffffff">OFF</text>`
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${parts.join('')}</svg>`;
}

/** Builds the photo the shop owner sees and downloads. */
export async function renderPhoto(source: Uint8Array, opts: RenderOptions): Promise<Uint8Array> {
  const scale = opts.width && opts.width < 1080 ? opts.width / 1080 : 1;
  const W = Math.round(SIZES[opts.format].width * scale);
  const H = Math.round(SIZES[opts.format].height * scale);

  const img = PhotonImage.new_from_byteslice(source);
  const sw = img.get_width();
  const sh = img.get_height();
  let canvas: PhotonImage;

  try {
    if (opts.format === 'feed') {
      // Fill the 4:5 frame (crop the center).
      const target = W / H;
      let cw = sw;
      let ch = sh;
      if (sw / sh > target) cw = Math.round(sh * target);
      else ch = Math.round(sw / target);
      const x = Math.round((sw - cw) / 2);
      const y = Math.round((sh - ch) / 2);
      const cropped = crop(img, x, y, x + cw, y + ch);
      canvas = resize(cropped, W, H, TRIANGLE);
      cropped.free();
    } else {
      // Keep the WHOLE outfit visible: photo centered on a blurred copy of itself.
      const tiny = resize(img, Math.max(8, Math.round(W / 24)), Math.max(8, Math.round(H / 24)), TRIANGLE);
      canvas = resize(tiny, W, H, GAUSSIAN);
      tiny.free();
      const fit = Math.min(W / sw, H / sh);
      const mw = Math.round(sw * fit);
      const mh = Math.round(sh * fit);
      const main = resize(img, mw, mh, TRIANGLE);
      watermark(canvas, main, BigInt(Math.round((W - mw) / 2)), BigInt(Math.round((H - mh) / 2)));
      main.free();
    }
  } finally {
    img.free();
  }

  if (opts.discount || opts.watermarkText) {
    const layer = PhotonImage.new_from_byteslice(await svgToPng(overlaySvg(W, H, opts.format, opts.discount, opts.watermarkText)));
    watermark(canvas, layer, 0n, 0n); // alpha-blends the transparent layer on top
    layer.free();
  }

  const jpeg = canvas.get_bytes_jpeg(85);
  canvas.free();
  return jpeg;
}

/**
 * DEMO MODE (no FASHN_API_KEY): 3 placeholder results with the product on a
 * colored background, so you can test the whole flow without AI cost.
 */
export async function makeDemoPhotos(product: Uint8Array, background: Uint8Array, count: number): Promise<Uint8Array[]> {
  const W = 1080;
  const H = 1350;
  const results: Uint8Array[] = [];
  const src = PhotonImage.new_from_byteslice(product);
  const fit = Math.min((W * 0.62) / src.get_width(), (H * 0.62) / src.get_height());
  const pw = Math.round(src.get_width() * fit);
  const ph = Math.round(src.get_height() * fit);
  const productImg = resize(src, pw, ph, TRIANGLE);
  src.free();

  for (let i = 0; i < count; i++) {
    const bg = coverResize(background, W, H);
    watermark(bg, productImg, BigInt(Math.round((W - pw) / 2)), BigInt(Math.round((H - ph) / 2)));
    const label = PhotonImage.new_from_byteslice(
      await svgToPng(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
        <rect x="${W / 2 - 230}" y="${H - 110}" width="460" height="64" rx="32" fill="#000" fill-opacity="0.45"/>
        <text x="${W / 2}" y="${H - 66}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="34" fill="#fff">DEMO ${i + 1}/${count} · sin IA</text>
      </svg>`)
    );
    watermark(bg, label, 0n, 0n);
    label.free();
    results.push(bg.get_bytes_jpeg(90));
    bg.free();
  }
  productImg.free();
  return results;
}

/** Background photo cropped to fill W×H (center crop). */
function coverResize(bytes: Uint8Array, W: number, H: number): PhotonImage {
  const img = PhotonImage.new_from_byteslice(bytes);
  const sw = img.get_width();
  const sh = img.get_height();
  let cw = sw;
  let ch = sh;
  if (sw / sh > W / H) cw = Math.round(sh * (W / H));
  else ch = Math.round(sw / (W / H));
  const x = Math.round((sw - cw) / 2);
  const y = Math.round((sh - ch) / 2);
  const cropped = crop(img, x, y, x + cw, y + ch);
  const out = resize(cropped, W, H, TRIANGLE);
  img.free();
  cropped.free();
  return out;
}

/**
 * Places a transparent PNG cut-out of a person (from FASHN background-remove)
 * on the chosen background, standing near the bottom, with a soft floor shadow.
 * Output: 1080×1350 JPEG (4:5).
 */
export async function placeOnBackground(cutoutPng: Uint8Array, background: Uint8Array): Promise<Uint8Array> {
  const W = 1080;
  const H = 1350;
  const canvas = coverResize(background, W, H);

  const person = PhotonImage.new_from_byteslice(cutoutPng);
  // Fit the person into ~92% of the height (and 90% of the width).
  const fit = Math.min((H * 0.92) / person.get_height(), (W * 0.9) / person.get_width());
  const pw = Math.round(person.get_width() * fit);
  const ph = Math.round(person.get_height() * fit);
  const scaled = resize(person, pw, ph, TRIANGLE);
  person.free();
  const x = Math.round((W - pw) / 2);
  const y = H - ph - Math.round(H * 0.02);

  // Soft elliptical shadow under the feet so the person doesn't look "floating".
  const shadow = PhotonImage.new_from_byteslice(
    await svgToPng(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
      <defs><filter id="b"><feGaussianBlur stdDeviation="18"/></filter></defs>
      <ellipse cx="${W / 2}" cy="${y + ph - 6}" rx="${pw * 0.32}" ry="${Math.max(14, pw * 0.05)}" fill="#000" fill-opacity="0.28" filter="url(#b)"/>
    </svg>`)
  );
  watermark(canvas, shadow, 0n, 0n);
  shadow.free();

  watermark(canvas, scaled, BigInt(x), BigInt(y));
  scaled.free();
  const jpeg = canvas.get_bytes_jpeg(90);
  canvas.free();
  return jpeg;
}

/** Re-encodes any image (e.g. the PNG Gemini returns) as JPEG to save storage. */
export function toJpeg(input: Uint8Array, quality = 90): Uint8Array {
  const img = PhotonImage.new_from_byteslice(input);
  try {
    return img.get_bytes_jpeg(quality);
  } finally {
    img.free();
  }
}
