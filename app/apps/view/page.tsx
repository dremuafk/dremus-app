"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import InnerPageShell from "../../components/InnerPageShell";
import AppDetailView from "../../components/AppDetailView";
import { loadPublicAppById, type SiteApp } from "@/lib/catalog";
import { apps as staticApps } from "@/lib/apps";

function DetailBody() {
  const params = useSearchParams();
  const id = params.get("id") || "";
  const [app, setApp] = useState<SiteApp | null>(() => {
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
  });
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
      <div className="min-h-[50vh] flex items-center justify-center text-[#152238]">Loading app…</div>
    );
  }

  if (missing || !app) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center gap-4 px-6 text-[#152238]">
        <h1 className="text-2xl font-medium">App not found</h1>
        <Link href="/apps/" className="underline">
          Back to apps
        </Link>
      </div>
    );
  }

  return <AppDetailView app={app} />;
}

export default function AppViewPage() {
  return (
    <InnerPageShell>
      <Suspense fallback={<div className="min-h-[50vh] flex items-center justify-center">Loading…</div>}>
        <DetailBody />
      </Suspense>
    </InnerPageShell>
  );
}
