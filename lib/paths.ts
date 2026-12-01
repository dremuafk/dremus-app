/** GitHub Pages project path, e.g. "/dremus-app" — empty in local dev. */
export const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

/** Live site base when env basePath is empty (local admin / bad Firestore seeds). */
const FALLBACK_BASE = "/dremus-app";

/** Prefix a root-relative public asset path with the site basePath. */
export function asset(path: string): string {
  if (!path) return path;
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("data:")) {
    return path;
  }
  let normalized = path.startsWith("/") ? path : `/${path}`;
  // Avoid double-prefixing values already stored with /dremus-app.
  if (normalized.startsWith(`${FALLBACK_BASE}/`)) {
    normalized = normalized.slice(FALLBACK_BASE.length);
  }
  return `${basePath}${normalized}`;
}

/**
 * Resolve a download / media URL so GitHub Pages never hits
 * https://dremuafk.github.io/downloads/... (missing /dremus-app).
 */
export function resolvePublicUrl(pathOrUrl: string | undefined, fallbackPath?: string): string {
  const raw = (pathOrUrl || fallbackPath || "").trim();
  if (!raw) return "";

  if (raw.startsWith("http://") || raw.startsWith("https://")) {
    return raw.replace(
      "https://dremuafk.github.io/downloads/",
      `https://dremuafk.github.io${basePath || FALLBACK_BASE}/downloads/`,
    );
  }

  const prefixed = asset(raw);
  if (prefixed.startsWith("http://") || prefixed.startsWith("https://")) {
    return prefixed;
  }
  // Absolute URL for <a download> / phrase redeem (works even if basePath was empty at seed time).
  const origin = "https://dremuafk.github.io";
  const withBase =
    prefixed.startsWith(FALLBACK_BASE) || basePath
      ? prefixed
      : `${FALLBACK_BASE}${prefixed.startsWith("/") ? prefixed : `/${prefixed}`}`;
  return `${origin}${withBase.startsWith("/") ? withBase : `/${withBase}`}`;
}
