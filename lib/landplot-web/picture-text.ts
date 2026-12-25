/** Gemini picture→coordinate table reader via Cloud Function (key stays on the server). */

import { FUNCTIONS_BASE } from "@/lib/firebase";

function mimeFromFile(file: File): string {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

function fileToBase64(file: File): Promise<string> {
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
  if (file.size > MAX_PICTURE_BYTES) {
    throw new Error("That picture is too large. Use a photo under 4 MB.");
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new Error("You are offline. Connect to the internet to read a picture.");
  }

  onProgress?.({ status: "Reading the picture…" });
  const mime = mimeFromFile(file);
  const data = await fileToBase64(file);

  let res: Response;
  try {
    res = await fetch(`${FUNCTIONS_BASE}/readPictureText`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mime, data }),
    });
  } catch {
    throw new Error("Could not reach the picture reader. Check your connection and try again.");
  }

  let payload: { ok?: boolean; text?: string; error?: string } = {};
  try {
    payload = (await res.json()) as typeof payload;
  } catch {
    throw new Error("The picture reader returned an unexpected response.");
  }

  if (!res.ok || !payload.ok || !payload.text) {
    throw new Error(payload.error || "The picture could not be read.");
  }
  return payload.text;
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
