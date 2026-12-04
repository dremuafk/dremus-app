/** Resize + JPEG-compress an image File for local browser storage. */
export async function compressImageFile(
  file: File,
  opts?: { maxEdge?: number; quality?: number },
): Promise<string> {
  const maxEdge = opts?.maxEdge ?? 1280;
  const quality = opts?.quality ?? 0.72;

  const bitmap = await createImageBitmap(file);
  try {
    return await bitmapToJpegDataUrl(bitmap, maxEdge, quality);
  } finally {
    bitmap.close();
  }
}

/** Re-encode an existing data URL smaller (used when quota is tight). */
export async function recompressDataUrl(
  dataUrl: string,
  opts?: { maxEdge?: number; quality?: number },
): Promise<string> {
  const maxEdge = opts?.maxEdge ?? 960;
  const quality = opts?.quality ?? 0.58;
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const bitmap = await createImageBitmap(blob);
  try {
    return await bitmapToJpegDataUrl(bitmap, maxEdge, quality);
  } finally {
    bitmap.close();
  }
}

async function bitmapToJpegDataUrl(
  bitmap: ImageBitmap,
  maxEdge: number,
  quality: number,
): Promise<string> {
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not prepare the picture.");
  }
  ctx.drawImage(bitmap, 0, 0, w, h);

  const dataUrl = canvas.toDataURL("image/jpeg", quality);
  canvas.width = 0;
  canvas.height = 0;
  return dataUrl;
}

/** Rough byte size of a data URL payload. */
export function dataUrlBytes(dataUrl: string): number {
  const i = dataUrl.indexOf(",");
  const b64 = i >= 0 ? dataUrl.slice(i + 1) : dataUrl;
  return Math.floor((b64.length * 3) / 4);
}
