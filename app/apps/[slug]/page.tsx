import { notFound } from "next/navigation";
import AppDetailPageClient from "@/app/components/AppDetailPageClient";
import { apps } from "@/lib/apps";
import { pageMetadata } from "@/lib/seo";

export function generateStaticParams() {
  return apps.map((app) => ({ slug: app.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const app = apps.find((item) => item.id === slug);
  if (!app) {
    return pageMetadata({
      title: "App not found",
      description: "That app is not listed on Dremu's App.",
      path: `/apps/${slug}/`,
      index: false,
    });
  }
  return pageMetadata({
    title: app.name,
    description: app.tagline || app.description,
    path: `/apps/${app.id}/`,
  });
}

export default async function AppSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!apps.some((app) => app.id === slug)) notFound();
  return <AppDetailPageClient id={slug} />;
}
