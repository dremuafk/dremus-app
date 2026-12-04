import type { CSSProperties } from "react";

/** Shared skeleton primitives — match site navy/cream surfaces, no new look. */

export function SkeletonPulse({
  className = "",
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-[#d7e0ea]/80 ${className}`}
      style={style}
      aria-hidden
    />
  );
}

export function PageHeroSkeleton({
  titleWidth = "42%",
}: {
  titleWidth?: string;
}) {
  return (
    <section className="relative min-h-[55vh] flex items-end pb-16 lg:px-[80px] px-[24px] pt-32 overflow-hidden bg-[#0b1220]">
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(145deg, #0b1220 0%, #1a2d45 48%, #3d7ea6 130%)",
        }}
      />
      <div className="relative z-10 max-w-[900px] w-full space-y-4">
        <SkeletonPulse className="h-3 w-28 bg-white/15" />
        <SkeletonPulse
          className="h-12 lg:h-16 bg-white/20"
          style={{ width: titleWidth, maxWidth: "100%" }}
        />
        <SkeletonPulse className="h-4 w-full max-w-[36ch] bg-white/10" />
        <SkeletonPulse className="h-4 w-3/4 max-w-[28ch] bg-white/10" />
      </div>
    </section>
  );
}

export function AppsCatalogSkeleton({ cards = 2 }: { cards?: number }) {
  return (
    <div className="space-y-10" aria-busy="true" aria-label="Loading apps">
      {Array.from({ length: cards }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl border border-[#d7e0ea] bg-white/70 p-5 lg:p-8"
        >
          <div className="flex items-center gap-4 mb-5">
            <SkeletonPulse className="w-14 h-14 rounded-[14px]" />
            <div className="flex-1 space-y-2">
              <SkeletonPulse className="h-3 w-40" />
              <SkeletonPulse className="h-6 w-56" />
            </div>
          </div>
          <SkeletonPulse className="h-4 w-full max-w-xl mb-2" />
          <SkeletonPulse className="h-4 w-4/5 max-w-lg mb-6" />
          <div className="grid grid-cols-3 gap-3 max-w-md">
            <SkeletonPulse className="aspect-[9/16]" />
            <SkeletonPulse className="aspect-[9/16]" />
            <SkeletonPulse className="aspect-[9/16]" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function AppDetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading app">
      <section className="relative min-h-[48vh] bg-[#0b1220] lg:px-[80px] px-[24px] pt-32 pb-14">
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(145deg, #0b1220 0%, #1a2d45 48%, #3d7ea6 130%)",
          }}
        />
        <div className="relative z-10 flex flex-col lg:flex-row gap-8 items-end">
          <SkeletonPulse className="w-24 h-24 rounded-2xl bg-white/20" />
          <div className="flex-1 space-y-3 w-full">
            <SkeletonPulse className="h-3 w-32 bg-white/15" />
            <SkeletonPulse className="h-10 w-72 max-w-full bg-white/20" />
            <SkeletonPulse className="h-4 w-full max-w-md bg-white/10" />
            <div className="flex gap-3 pt-2">
              <SkeletonPulse className="h-11 w-36 bg-white/15" />
              <SkeletonPulse className="h-11 w-36 bg-white/15" />
            </div>
          </div>
        </div>
      </section>
      <section className="lg:px-[80px] px-[24px] py-12 bg-[#f0f4f8]">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonPulse key={i} className="aspect-[9/16]" />
          ))}
        </div>
      </section>
    </div>
  );
}

export function ContentBlockSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <section
      className="lg:px-[80px] px-[24px] lg:py-[80px] py-[60px] bg-[#f0f4f8]"
      aria-busy="true"
    >
      <div className="max-w-3xl space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <SkeletonPulse
            key={i}
            className="h-4"
            style={{ width: `${88 - i * 8}%`, maxWidth: "100%" }}
          />
        ))}
      </div>
    </section>
  );
}

/** Full inner-page placeholder used by route loading.tsx files. */
export function InnerPageRouteSkeleton({
  variant = "apps",
}: {
  variant?: "apps" | "about" | "contact" | "detail" | "admin";
}) {
  if (variant === "detail") {
    return (
      <main className="relative z-10 min-h-screen bg-[#f0f4f8]">
        <AppDetailSkeleton />
      </main>
    );
  }
  if (variant === "admin") {
    return (
      <main className="relative z-10 min-h-screen bg-[#f0f4f8] flex items-center justify-center">
        <div className="w-full max-w-sm space-y-3 px-6">
          <SkeletonPulse className="h-8 w-40 mx-auto" />
          <SkeletonPulse className="h-4 w-56 mx-auto" />
          <SkeletonPulse className="h-32 w-full mt-6" />
        </div>
      </main>
    );
  }
  return (
    <main className="relative z-10 min-h-screen bg-[#f0f4f8]">
      <PageHeroSkeleton
        titleWidth={
          variant === "about" ? "36%" : variant === "contact" ? "48%" : "28%"
        }
      />
      {variant === "apps" ? (
        <section className="lg:px-[80px] px-[24px] lg:py-[100px] py-[70px] bg-[#f0f4f8]">
          <AppsCatalogSkeleton />
        </section>
      ) : (
        <ContentBlockSkeleton />
      )}
    </main>
  );
}
