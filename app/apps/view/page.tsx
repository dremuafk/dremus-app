"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AppDetailSkeleton } from "../../components/Skeleton";
import InnerPageShell from "../../components/InnerPageShell";
import { appDetailPath } from "@/lib/apps";

function RedirectToStaticApp() {
  const params = useSearchParams();
  const router = useRouter();
  const id = (params.get("id") || "").trim();

  useEffect(() => {
    if (!id) {
      router.replace("/apps/");
      return;
    }
    router.replace(appDetailPath(id));
  }, [id, router]);

  return <AppDetailSkeleton />;
}

export default function AppViewPage() {
  return (
    <InnerPageShell>
      <Suspense fallback={<AppDetailSkeleton />}>
        <RedirectToStaticApp />
      </Suspense>
    </InnerPageShell>
  );
}
