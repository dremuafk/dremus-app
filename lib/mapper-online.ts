/** Public Cloudflare Pages host for the online LandPlot Mapper. */
export const CLOUDFLARE_MAPPER_ORIGIN = "https://landplot-mapper.pages.dev";

export const MAPPER_PATH = "/apps/landplot-mapper/web/";

export const CLOUDFLARE_MAPPER_URL = `${CLOUDFLARE_MAPPER_ORIGIN}${MAPPER_PATH}`;

/** Absolute mapper URL when GitHub Pages should send visitors to Cloudflare. */
export function mapperOnlineHref(): string {
  const remote = process.env.NEXT_PUBLIC_MAPPER_ONLINE_URL?.trim();
  if (remote) return remote;
  return MAPPER_PATH;
}

export function mapperMovedOffGithub(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_MAPPER_ONLINE_URL?.trim());
}

export function isCloudflareHost(): boolean {
  return process.env.NEXT_PUBLIC_HOST === "cloudflare";
}
