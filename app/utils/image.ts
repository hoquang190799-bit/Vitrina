/* =============================================================
 * utils/image.ts: shrink photos in the browser before uploading
 * -------------------------------------------------------------
 * Phone photos are often 5–12 MB. Resizing to max 2000 px as JPEG
 * makes uploads fast on mobile data and converts iPhone HEIC photos
 * (when the browser can open them) into JPEG the server can read.
 * ============================================================= */
export async function compressImage(file: File, maxSide = 2000, quality = 0.9): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff'; // transparent PNG → white background
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    return blob ?? file;
  } catch {
    return file; // browser couldn't decode it: let the server try
  }
}
