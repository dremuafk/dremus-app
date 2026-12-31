import type { NextConfig } from "next";

const repoName = "dremus-app";
const isGithubPages = process.env.GITHUB_PAGES === "true";
const isCloudflare = process.env.CLOUDFLARE_PAGES === "true";
const basePath = isGithubPages ? `/${repoName}` : "";
const cloudflareOrigin = "https://landplot-mapper.pages.dev";

const nextConfig: NextConfig = {
  output: "export",
  images: {
    unoptimized: true,
  },
  trailingSlash: true,
  basePath,
  assetPrefix: basePath || undefined,
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
    NEXT_PUBLIC_HOST: isCloudflare ? "cloudflare" : isGithubPages ? "github" : "",
    NEXT_PUBLIC_SITE_ORIGIN: isCloudflare ? cloudflareOrigin : "",
    NEXT_PUBLIC_MAPPER_ONLINE_URL: isGithubPages
      ? `${cloudflareOrigin}/apps/landplot-mapper/web/`
      : "",
  },
  experimental: {
    optimizePackageImports: ["@iconify/react", "framer-motion"],
  },
};

export default nextConfig;
