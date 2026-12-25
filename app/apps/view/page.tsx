"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AppDetailSkeleton } from "../../components/Skeleton";
import InnerPageShell from "../../components/InnerPageShell";
import AppDetailPageClient from "../../components/AppDetailPageClient";
import { appDetailPath, apps } from "@/lib/apps";

function AppViewInner() {
  const params = useSearchParams();
  const router = useRouter();
  const id = (params.get("id") || "").trim();
  const builtIn = apps.some((app) => app.id === id);

  useEffect(() => {
    if (!id) {
      router.replace("/apps/");
      return;
    }
    if (builtIn) {
      router.replace(appDetailPath(id));
    }
  }, [id, builtIn, router]);

  if (!id || builtIn) {
    return (
      <InnerPageShell>
        <AppDetailSkeleton />
      </InnerPageShell>
    );
  }

  return <AppDetailPageClient id={id} />;
}

export default function AppViewPage() {
  return (
    <Suspense
      fallback={
        <InnerPageShell>
          <AppDetailSkeleton />
        </InnerPageShell>
      }
    >
      <AppViewInner />
    </Suspense>
  );
}
