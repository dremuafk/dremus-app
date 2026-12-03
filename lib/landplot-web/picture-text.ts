/** Gemini picture→coordinate table reader (same flow as PC/Android PictureTextReader). */

/** Same primary/lighter pair as PC/Android; public flash ids as fallbacks. */
const MAIN_MODELS = ["gemini-3.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"];
const LIGHTER_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-2.0-flash-lite",
  "gemini-1.5-flash-8b",
];

/** Set NEXT_PUBLIC_GEMINI_API_KEY in .env.local / GitHub Actions (never commit the key). */
const GEMINI_API_KEY = process.env.NEXT_PUBLIC_GEMINI_API_KEY?.trim() || "";

const PROMPT = `This photo is a printed survey coordinate table.
Read every point you can see.
Reply with plain text only.
The first line must be exactly: Point\tEasting\tNorthing
Then one point per line, three columns separated by a single tab: point name, easting or X, northing or Y.
If the sheet uses latitude and longitude, the first line must be exactly: Point\tLongitude\tLatitude
Use a dot as the decimal separator. Copy every digit as printed. Do not round.
If a point has no name, use P1, P2, and so on in order.
Do not add markdown, comments, or blank lines.
If there is no coordinate table, reply with exactly NONE.`;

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

function extractTableText(raw: string): string {
  let decoded: unknown;
  try {
    decoded = JSON.parse(raw);
  } catch {
    return "";
  }
  if (!decoded || typeof decoded !== "object") return "";
  const candidates = (decoded as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates) || !candidates.length) return "";
  const first = candidates[0];
  if (!first || typeof first !== "object") return "";
  const content = (first as { content?: { parts?: unknown } }).content;
  const parts = content?.parts;
  if (!Array.isArray(parts)) return "";
  const buffer: string[] = [];
  for (const part of parts) {
    if (part && typeof part === "object" && typeof (part as { text?: string }).text === "string") {
      buffer.push((part as { text: string }).text);
    }
  }
  return buffer
    .join("\n")
    .replace(/```(?:text|tsv|csv|plaintext)?/g, "")
    .replace(/```/g, "")
    .trim();
}

function failureMessage(status: number): string {
  if (status === 429 || status === 503 || status === 500) {
    return "The AI is busy at the moment. Try later.";
  }
  if (status === 403) {
    return "The picture reader refused this request.";
  }
  if (status === 404) {
    return "The picture reader model is unavailable. Try later.";
  }
  return "The picture could not be read.";
}

type AskResult =
  | { ok: true; text: string }
  | { ok: false; status: number; tryNext: boolean };

async function askModel(
  model: string,
  mime: string,
  data: string,
): Promise<AskResult> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": GEMINI_API_KEY,
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { inline_data: { mime_type: mime, data } },
            { text: PROMPT },
          ],
        },
      ],
      generationConfig: { temperature: 0, maxOutputTokens: 8192 },
    }),
  });
  const raw = await res.text();
  if (res.status === 200) {
    const text = extractTableText(raw);
    if (!text || text === "NONE") {
      throw new Error(
        "No coordinate table could be read from that picture. Hold the sheet flat, fill the frame, and try again.",
      );
    }
    return { ok: true, text };
  }
  const busy =
    res.status === 404 ||
    res.status === 429 ||
    res.status === 500 ||
    res.status === 503;
  return { ok: false, status: res.status, tryNext: busy };
}

export type PictureReadProgress = {
  status: string;
};

/**
 * Reads a surveyed coordinate table from a photo via Gemini (PC/phone parity).
 */
export async function readPictureText(
  file: File,
  onProgress?: (p: PictureReadProgress) => void,
): Promise<string> {
  if (!file || file.size === 0) {
    throw new Error("That picture is empty. Take it again.");
  }
  if (!GEMINI_API_KEY) {
    throw new Error("Picture reading is not configured for this site.");
  }

  onProgress?.({ status: "Reading the picture…" });
  const mime = mimeFromFile(file);
  const data = await fileToBase64(file);

  const tryModels = async (models: string[]): Promise<AskResult> => {
    let last: AskResult = { ok: false, status: 503, tryNext: true };
    for (const model of models) {
      try {
        const result = await askModel(model, mime, data);
        if (result.ok) return result;
        last = result;
        if (!result.tryNext) return result;
      } catch (err) {
        if (err instanceof Error && err.message.startsWith("No coordinate")) {
          throw err;
        }
        last = { ok: false, status: 503, tryNext: true };
      }
    }
    return last;
  };

  const main = await tryModels(MAIN_MODELS);
  if (main.ok) return main.text;
  if (!main.tryNext) throw new Error(failureMessage(main.status));

  onProgress?.({ status: "The AI is busy. Trying the lighter model…" });
  const lighter = await tryModels(LIGHTER_MODELS);
  if (lighter.ok) return lighter.text;
  throw new Error(failureMessage(lighter.status));
}

export async function hasCamera(): Promise<boolean> {
  try {
    if (!navigator.mediaDevices?.enumerateDevices) return false;
    const devices = await navigator.mediaDevices.enumerateDevices();
    if (devices.some((d) => d.kind === "videoinput")) return true;
    // Labels may be empty until permission — probe briefly.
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
