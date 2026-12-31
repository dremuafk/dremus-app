/** Gemini picture→coordinate table reader via Cloud Function (key stays on the server). */

import { FUNCTIONS_BASE } from "@/lib/firebase";

function mimeFromFile(file: File): string {
  const type = (file.type || "").trim().toLowerCase();
  if (type === "image/jpg" || type === "image/pjpeg") return "image/jpeg";
  if (type === "image/jpeg" || type === "image/png" || type === "image/webp" || type === "image/gif") {
    return type;
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error("Could not read that picture."));
    reader.readAsDataURL(file);
  });
}

export type PictureReadProgress = {
  status: string;
};

const MAX_PICTURE_BYTES = 4 * 1024 * 1024;
const MAX_EDGE = 1800;

async function canvasJpeg(bitmap: ImageBitmap, quality: number): Promise<Blob> {
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.width = 0;
    canvas.height = 0;
    throw new Error("Could not prepare the picture.");
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((next) => resolve(next), "image/jpeg", quality);
  });
  canvas.width = 0;
  canvas.height = 0;
  if (!blob) throw new Error("Could not prepare the picture.");
  return blob;
}

/** Shrink phone photos so the reader gets a JPEG under 4 MB. */
async function preparePicture(file: File): Promise<{ mime: string; blob: Blob }> {
  try {
    const bitmap = await createImageBitmap(file);
    try {
      let quality = 0.86;
      let blob = await canvasJpeg(bitmap, quality);
      while (blob.size > MAX_PICTURE_BYTES && quality > 0.5) {
        quality -= 0.12;
        blob = await canvasJpeg(bitmap, quality);
      }
      if (blob.size > MAX_PICTURE_BYTES) {
        throw new Error("That picture is too large. Use a photo under 4 MB.");
      }
      return { mime: "image/jpeg", blob };
    } finally {
      bitmap.close();
    }
  } catch (error) {
    if (error instanceof Error && /too large|prepare the picture/.test(error.message)) {
      throw error;
    }
    if (file.size > MAX_PICTURE_BYTES) {
      throw new Error("That picture is too large. Use a photo under 4 MB.");
    }
    return { mime: mimeFromFile(file), blob: file };
  }
}

/**
 * Reads a surveyed coordinate table from a photo via the Gemini Cloud Function.
 */
export async function readPictureText(
  file: File,
  onProgress?: (p: PictureReadProgress) => void,
): Promise<string> {
  if (!file || file.size === 0) {
    throw new Error("That picture is empty. Take it again.");
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new Error("You are offline. Connect to the internet to read a picture.");
  }

  onProgress?.({ status: "Reading the picture…" });
  const prepared = await preparePicture(file);
  const data = await fileToBase64(prepared.blob);

  const postPicture = async () => {
    const res = await fetch(`${FUNCTIONS_BASE}/readPictureText`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mime: prepared.mime, data }),
    });
    let payload: { ok?: boolean; text?: string; error?: string } = {};
    try {
      payload = (await res.json()) as typeof payload;
    } catch {
      throw new Error("The picture reader returned an unexpected response.");
    }
    return { res, payload };
  };

  let result: { res: Response; payload: { ok?: boolean; text?: string; error?: string } };
  try {
    result = await postPicture();
    if (!result.res.ok || !result.payload.ok || !result.payload.text) {
      const retryable = result.res.status >= 500;
      if (retryable) result = await postPicture();
    }
  } catch {
    try {
      result = await postPicture();
    } catch {
      throw new Error("Could not reach the picture reader. Check your connection and try again.");
    }
  }

  if (!result.res.ok || !result.payload.ok || !result.payload.text) {
    throw new Error(result.payload.error || "The picture could not be read.");
  }
  return result.payload.text;
}

export async function hasCamera(): Promise<boolean> {
  try {
    if (!navigator.mediaDevices?.enumerateDevices) return false;
    const devices = await navigator.mediaDevices.enumerateDevices();
    if (devices.some((d) => d.kind === "videoinput")) return true;
    if (!navigator.mediaDevices.getUserMedia) return false;
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
      audio: false,
    });
    stream.getTracks().forEach((t) => t.stop());
    return true;
  } catch {
    return false;
  }
}
