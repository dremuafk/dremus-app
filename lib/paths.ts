/** GitHub Pages project path, e.g. "/dremus-app" — empty in local dev. */
export const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

/** Live site base when env basePath is empty (local admin / bad Firestore seeds). */
const FALLBACK_BASE =
  process.env.NEXT_PUBLIC_HOST === "cloudflare" ? "" : "/dremus-app";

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

function publicOrigin(): string {
  if (process.env.NEXT_PUBLIC_HOST === "cloudflare") {
    return (
      process.env.NEXT_PUBLIC_SITE_ORIGIN?.trim() ||
      "https://landplot-mapper.pages.dev"
    );
  }
  return "https://dremuafk.github.io";
}

function fixGithubPagesPath(url: string): string {
  const root = `${publicOrigin()}${basePath || FALLBACK_BASE}`;
  return url
    .replace("https://dremuafk.github.io/downloads/", `${root}/downloads/`)
    .replace("https://dremuafk.github.io/apps/", `${root}/apps/`);
}

/**
 * Resolve a download / media URL so GitHub Pages never hits
 * https://dremuafk.github.io/downloads/... (missing /dremus-app).
 */
export function resolvePublicUrl(pathOrUrl: string | undefined, fallbackPath?: string): string {
  const raw = (pathOrUrl || fallbackPath || "").trim();
  if (!raw) return "";

  if (raw.startsWith("http://") || raw.startsWith("https://")) {
    return fixGithubPagesPath(raw);
  }

  const prefixed = asset(raw);
  if (prefixed.startsWith("http://") || prefixed.startsWith("https://")) {
    return prefixed;
  }
  // Absolute URL for <a download> / phrase redeem (works even if basePath was empty at seed time).
  const origin = publicOrigin();
  const withBase =
    (FALLBACK_BASE && prefixed.startsWith(FALLBACK_BASE)) || basePath
      ? prefixed
      : `${FALLBACK_BASE}${prefixed.startsWith("/") ? prefixed : `/${prefixed}`}`;
  return `${origin}${withBase.startsWith("/") ? withBase : `/${withBase}`}`;
}

/** Icons, covers, screenshots, gallery — keep relative paths on the GH Pages basePath. */
export function resolveMediaUrl(pathOrUrl: string | undefined): string {
  const raw = (pathOrUrl || "").trim();
  if (!raw) return "";
  if (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("data:")) {
    return fixGithubPagesPath(raw);
  }
  return asset(raw);
}
