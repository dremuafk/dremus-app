"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import InnerPageShell from "./InnerPageShell";
import AppDetailView from "./AppDetailView";
import { AppDetailSkeleton } from "./Skeleton";
import { loadPublicAppById, type SiteApp } from "@/lib/catalog";
import { apps as staticApps } from "@/lib/apps";

function staticSiteApp(id: string): SiteApp | null {
  const fallback = staticApps.find((a) => a.id === id);
  if (!fallback) return null;
  return {
    ...fallback,
    visible: true,
    downloadsPaused: false,
    inProgress: fallback.id === "building-boq",
    requiresPhrase: fallback.id === "landplot-mapper",
    sortOrder: 0,
    notes: fallback.notes || [],
    promoVideos: fallback.promoVideos || [],
    extraLinks: fallback.extraLinks || [],
    gallery: fallback.gallery || [],
  };
}

export default function AppDetailPageClient({ id }: { id: string }) {
  const [app, setApp] = useState<SiteApp | null>(() => staticSiteApp(id));
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(!id);

  useEffect(() => {
    let cancelled = false;
    if (!id) {
      setMissing(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    loadPublicAppById(id).then((next) => {
      if (cancelled) return;
      setApp(next);
      setMissing(!next);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading && !app) {
    return (
      <InnerPageShell>
        <AppDetailSkeleton />
      </InnerPageShell>
    );
  }

  if (missing || !app) {
    return (
      <InnerPageShell>
        <div className="min-h-[50vh] flex flex-col items-center justify-center gap-4 px-6 text-[#152238]">
          <h1 className="text-2xl font-medium">App not found</h1>
          <Link href="/apps/" className="underline">
            Back to apps
          </Link>
        </div>
      </InnerPageShell>
    );
  }

  return (
    <InnerPageShell>
      <AppDetailView app={app} />
    </InnerPageShell>
  );
}
