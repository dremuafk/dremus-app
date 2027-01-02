"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";
import type { SiteApp } from "@/lib/catalog";
import { appDetailPath, apps as staticApps } from "@/lib/apps";
import {
  applyHomeAppsLimit,
  defaultHomeSettings,
} from "@/lib/homeSettings-core";
import AppDownloadActions from "./AppDownloadActions";
import SiteImg from "./SiteImg";

function fallbackApps(): SiteApp[] {
  return staticApps.map((app, index) => ({
    ...app,
    visible: true,
    downloadsPaused: false,
    inProgress: app.id === "building-boq",
    requiresPhrase: app.id === "landplot-mapper",
    sortOrder: index,
  }));
}

function formatAppLastUpdated(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function Shot({
  src,
  alt,
  priority = false,
}: {
  src: string;
  alt: string;
  priority?: boolean;
}) {
  return (
    <div className="relative aspect-[9/16] overflow-hidden bg-[#0f1a2a] [content-visibility:auto]">
      <SiteImg
        src={src}
        alt={alt}
        width={420}
        height={747}
        sizes="(max-width: 1024px) 30vw, 220px"
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "low"}
        className="absolute inset-0 w-full h-full object-cover"
      />
    </div>
  );
}

type Props = {
  mode?: "home" | "page";
};

export default function AppsCatalog({ mode = "page" }: Props) {
  const local = fallbackApps();
  const [apps, setApps] = useState<SiteApp[]>(local);
  const [homeLimit, setHomeLimit] = useState(defaultHomeSettings.homeAppsLimit);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const [{ loadPublicApps, mergeWithLocalMedia }, { loadHomeSettings }] =
        await Promise.all([
          import("@/lib/catalog"),
          import("@/lib/homeSettings"),
        ]);
      if (cancelled) return;
      const [list, home] = await Promise.all([
        loadPublicApps(),
        loadHomeSettings(),
      ]);
      if (cancelled) return;
      if (list.length) setApps(mergeWithLocalMedia(list, local));
      setHomeLimit(home.homeAppsLimit);
    })();

    return () => {
      cancelled = true;
    };
    // local is stable for this mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const homeApps = mode === "home" ? applyHomeAppsLimit(apps, homeLimit) : apps;

  if (mode === "home") {
    return (
      <div className="mt-[60px] flex flex-col gap-[100px]">
        {homeApps.map((app, index) => (
          <article
            key={app.id}
            className={`flex lg:flex-row flex-col items-start justify-between gap-[40px] ${
              index % 2 === 1 ? "lg:flex-row-reverse" : ""
            }`}
          >
            <div className="lg:w-[42%] w-full">
              <div className="flex items-center gap-4 mb-4">
                {app.icon && (
                  <SiteImg
                    src={app.icon}
                    alt={`${app.name} icon`}
                    width={56}
                    height={56}
                    loading={index === 0 ? "eager" : "lazy"}
                    fetchPriority={index === 0 ? "high" : "auto"}
                    className="rounded-[14px] w-14 h-14 object-cover"
                  />
                )}
                <p className="lg:text-[0.75vw] text-[11.5px] tracking-[0.2em] uppercase text-[#152238]/70">
                  {app.category} · {app.version}
                  {formatAppLastUpdated(app.lastUpdatedAt)
                    ? ` · Updated ${formatAppLastUpdated(app.lastUpdatedAt)}`
                    : ""}
                </p>
              </div>
              <h3 className="lg:text-[2.4vw] text-[32px] font-medium text-[#152238]">
                <Link href={appDetailPath(app.id)} className="hover:opacity-80 transition-opacity">
                  {app.name}
                </Link>
              </h3>
              <p className="lg:text-[1vw] text-[15px] text-[#152238]/80 mt-[12px]">{app.tagline}</p>
              <p className="lg:text-[1vw] text-[15px] lg:leading-[1.5vw] leading-[24px] text-[#152238] mt-[28px]">
                {app.description}
              </p>
              {app.features && (
                <ul className="mt-6 flex flex-col gap-2">
                  {app.features.slice(0, 4).map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-[14px] text-[#152238]/85">
                      <Icon icon="mdi:check-circle-outline" className="w-5 h-5 text-[#3d7ea6] shrink-0 mt-0.5" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-5 flex flex-wrap gap-2 text-[11px] tracking-[0.14em] uppercase text-[#152238]/70">
                {app.inProgress && <span className="text-[#C56A2D]">In progress</span>}
                {app.id === "building-boq" ? (
                  <>
                    <span>ETABS plugin</span>
                    <span>Revit plugin</span>
                    <span>More hosts</span>
                  </>
                ) : (
                  <>
                    {app.platforms.includes("windows") && <span>Windows</span>}
                    {app.platforms.includes("android") && <span>Android</span>}
                    {app.platforms.includes("web") && <span>Web</span>}
                  </>
                )}
              </div>
              <div className="mt-8">
                <AppDownloadActions app={app} windowsLabel="Windows PC" playLabel="Google Play" />
              </div>
              {app.inProgress ? (
                <p className="mt-5 text-[12px] leading-[18px] text-[#152238]/65 max-w-[42ch]">
                  {app.id === "building-boq"
                    ? "A host plugin for ETABS, Revit, and more — not a standalone app. Listed early so you can preview what’s coming."
                    : "This app is listed early so you can see what is coming. Download unlocks when the release is ready."}
                </p>
              ) : (
                app.platforms.includes("windows") && (
                  <p className="mt-5 text-[12px] leading-[18px] text-[#152238]/65 max-w-[42ch]">
                    {app.requiresPhrase
                      ? "Windows download needs a phrase code. A one-month trial activates automatically after install. Paid phrases are entered once in the app."
                      : "Windows: run the installer. If SmartScreen appears, choose More info → Run anyway."}
                  </p>
                )
              )}
            </div>
            <div className="lg:w-[50%] w-full">
              {app.screenshots && app.screenshots.length > 0 ? (
                <div className="grid grid-cols-3 gap-3">
                  {app.screenshots.slice(0, 3).map((src, shotIndex) => (
                    <Shot
                      key={src}
                      src={src}
                      alt={`${app.name} screenshot`}
                      priority={index === 0 && shotIndex === 0}
                    />
                  ))}
                </div>
              ) : app.cover ? (
                <div className="relative w-full aspect-[16/10] overflow-hidden bg-[#0f1a2a]">
                  <SiteImg
                    src={app.cover}
                    alt={app.name}
                    width={960}
                    height={600}
                    loading={index === 0 ? "eager" : "lazy"}
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                </div>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-20">
      {apps.map((app, index) => (
        <article
          key={app.id}
          id={app.id}
          className="grid lg:grid-cols-2 gap-10 items-start border-t border-[#152238]/15 pt-12"
        >
          <div>
            <div className="flex items-center gap-4 mb-3">
              {app.icon && (
                <SiteImg
                  src={app.icon}
                  alt={`${app.name} icon`}
                  width={48}
                  height={48}
                  loading={index === 0 ? "eager" : "lazy"}
                  className="rounded-[12px] w-12 h-12 object-cover"
                />
              )}
              <p className="text-[11.5px] tracking-[0.2em] uppercase text-[#152238]/70">
                {app.category} · {app.version}
                {formatAppLastUpdated(app.lastUpdatedAt)
                  ? ` · Updated ${formatAppLastUpdated(app.lastUpdatedAt)}`
                  : ""}
              </p>
            </div>
            <h2 className="mt-1 text-[32px] lg:text-[2.2vw] font-medium text-[#152238]">
              <Link href={appDetailPath(app.id)} className="hover:opacity-80 transition-opacity">
                {app.name}
              </Link>
            </h2>
            <p className="mt-3 text-[#152238]/80">{app.tagline}</p>
            <p className="mt-6 text-[15px] leading-[1.65] text-[#152238] max-w-[48ch]">{app.description}</p>
            {app.features && (
              <ul className="mt-6 flex flex-col gap-2">
                {app.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-[14px] text-[#152238]/85">
                    <Icon icon="mdi:check-circle-outline" className="w-5 h-5 text-[#3d7ea6] shrink-0 mt-0.5" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-5 flex flex-wrap gap-2 text-[11px] tracking-[0.14em] uppercase text-[#152238]/70">
              {app.inProgress && <span className="text-[#C56A2D]">In progress</span>}
              {app.id === "building-boq" ? (
                <>
                  <span>ETABS plugin</span>
                  <span>Revit plugin</span>
                  <span>More hosts</span>
                </>
              ) : (
                <>
                  {app.platforms.includes("windows") && <span>Windows</span>}
                  {app.platforms.includes("android") && <span>Android</span>}
                  {app.platforms.includes("web") && <span>Web</span>}
                </>
              )}
            </div>
            <div className="mt-8">
              <AppDownloadActions
                app={app}
                windowsLabel="Windows PC"
                playLabel="Google Play"
              />
            </div>
          </div>
          <div>
            {app.screenshots && app.screenshots.length > 0 ? (
              <div className="grid grid-cols-3 gap-3">
                {app.screenshots.slice(0, 3).map((src, shotIndex) => (
                  <Shot
                    key={src}
                    src={src}
                    alt={`${app.name} screenshot`}
                    priority={index === 0 && shotIndex === 0}
                  />
                ))}
              </div>
            ) : null}
          </div>
        </article>
      ))}
    </div>
  );
}
