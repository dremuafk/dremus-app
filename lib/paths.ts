/** GitHub Pages project path, e.g. "/dremus-app" — empty in local dev. */
export const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

/** Prefix a root-relative public asset path with the site basePath. */
export function asset(path: string): string {
  if (!path) return path;
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("data:")) {
    return path;
  }
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${basePath}${normalized}`;
}
