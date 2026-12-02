/* =============================================================
 * server/utils/assets.ts: read files from /public on the server
 * -------------------------------------------------------------
 * Preset model and background photos live in public/presets/.
 * On Cloudflare they're served by the ASSETS binding; on Node (dev)
 * we ask our own server for them.
 * ============================================================= */
import type { H3Event } from 'h3';

export async function loadPublicFile(event: H3Event, path: string): Promise<Uint8Array> {
  const assets = (event.context as any).cloudflare?.env?.ASSETS;
  if (assets) {
    const res: Response = await assets.fetch(new URL(path, 'https://assets.local'));
    if (!res.ok) throw new Error(`Asset not found: ${path}`);
    return new Uint8Array(await res.arrayBuffer());
  }
  const bytes = await $fetch(path, { baseURL: getRequestURL(event).origin, responseType: 'arrayBuffer' });
  return new Uint8Array(bytes as ArrayBuffer);
}

/** bytes → "data:image/jpeg;base64,..." (FASHN accepts data URIs). */
export function toDataUri(bytes: Uint8Array): string {
  const b = bytes;
  const mime = b[0] === 0x89 ? 'image/png' : b[0] === 0x52 ? 'image/webp' : 'image/jpeg';
  return `data:${mime};base64,${Buffer.from(b).toString('base64')}`;
}
