"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { PlotPoint } from "@/lib/landplot-web/geometry";
import {
  fetchStaticMapDataUrl,
  setCachedReportMap,
} from "@/lib/landplot-web/static-map";

type Props = {
  points: PlotPoint[]; // lon=x, lat=y WGS84
  center: { lat: number; lng: number };
  /** Half-width of the view in meters (phone report radii). */
  radiusMeters: number;
  label: string;
  fillColor?: string;
  strokeColor?: string;
  className?: string;
  /** CSS height for the map canvas (taller cells for rowspan). */
  mapHeight?: string;
  /** Preferred render size for PDF parity. */
  exportWidth?: number;
  exportHeight?: number;
};

/**
 * Report map panel — pure satellite imagery with text place/road labels.
 */
export default function ReportMapPanel({
  points,
  center,
  radiusMeters,
  label,
  fillColor = "rgba(31, 78, 95, 0.4)",
  strokeColor = "#1F4E5F",
  className = "",
  mapHeight = "220px",
  exportWidth,
  exportHeight,
}: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 360, h: 220 });
  const [src, setSrc] = useState<string>("");
  const [failed, setFailed] = useState(false);

  const fillParent = mapHeight === "100%" || mapHeight === "100";

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.max(120, Math.round(el.clientWidth || 360));
      const h = Math.max(
        120,
        Math.round(el.clientHeight || (fillParent ? 400 : 220)),
      );
      setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const t1 = window.setTimeout(measure, 80);
    const t2 = window.setTimeout(measure, 400);
    return () => {
      ro.disconnect();
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [fillParent, mapHeight]);

  const mapPoints = useMemo(
    () =>
      points
        .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
        .map((p) => ({ lat: p.y, lng: p.x })),
    [points],
  );

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    setSrc("");
    if (hostRef.current) hostRef.current.dataset.lpMapReady = "0";

    const widthPx = exportWidth || Math.max(size.w, 320);
    const heightPx = exportHeight || Math.max(size.h, 220);

    void (async () => {
      const next = await fetchStaticMapDataUrl({
        center,
        radiusMeters,
        widthPx,
        heightPx,
        points: mapPoints,
        strokeColor,
        fillColor,
        cacheKey: label,
      });
      if (cancelled) return;
      if (!next) {
        setFailed(true);
        if (hostRef.current) hostRef.current.dataset.lpMapReady = "1";
        return;
      }
      setSrc(next);
      setCachedReportMap({
        label,
        dataUrl: next,
        widthPx,
        heightPx,
        radiusMeters,
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [
    center.lat,
    center.lng,
    radiusMeters,
    size.w,
    size.h,
    mapPoints,
    strokeColor,
    fillColor,
    label,
    exportWidth,
    exportHeight,
  ]);

  return (
    <div
      className={`rounded-xl overflow-hidden border border-[#E2DDD4] bg-white flex flex-col min-h-0 h-full ${className}`}
    >
      <p
        className="px-3 py-1.5 text-[12px] font-semibold shrink-0"
        style={{ color: "#1F4E5F" }}
      >
        {label}
      </p>
      <div
        ref={hostRef}
        className="w-full flex-1 min-h-0 bg-[#122018] landplot-report-map-host relative"
        data-lp-map-ready="0"
        data-lp-map-label={label}
        style={
          fillParent ? undefined : { height: mapHeight, minHeight: mapHeight }
        }
      >
        {src && !failed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={label}
            className="absolute inset-0 w-full h-full object-contain"
            onLoad={() => {
              if (hostRef.current) hostRef.current.dataset.lpMapReady = "1";
            }}
            onError={() => {
              setFailed(true);
              if (hostRef.current) hostRef.current.dataset.lpMapReady = "1";
            }}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-[12px] text-white/70 px-3 text-center">
            {failed ? "Map image unavailable" : "Loading satellite map…"}
          </div>
        )}
      </div>
    </div>
  );
}
