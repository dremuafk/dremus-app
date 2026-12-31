"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import type { CoordinateSettings } from "@/lib/landplot-web/crs";
import { describeCrs, isGeographic } from "@/lib/landplot-web/crs";
import type { PlotPoint } from "@/lib/landplot-web/geometry";
import { assessFromCrs, sideLengths } from "@/lib/landplot-web/geometry";
import { pointsForMap, toWgs84Vertices } from "@/lib/landplot-web/transform";
import { buildReportPdfBlob } from "@/lib/landplot-web/build-report-pdf";
import { saveBlobToDownloadFolder } from "@/lib/landplot-web/download-folder";
import { showWebInterstitial } from "@/lib/landplot-web/web-interstitial";
import {
  clearReportMapCache,
  getCachedReportMap,
  prepareReportMaps,
} from "@/lib/landplot-web/static-map";
import { reportSourceCaption } from "@/lib/landplot-web/report-source";
import { asset } from "@/lib/paths";
import type { ToastTone } from "./AppToast";
import PlotGoogleMap from "./PlotGoogleMap";
import ReportMapPanel from "./ReportMapPanel";
import ActionButton from "./ActionButton";

const MAP_EXPORT_SIZES = [
  { w: 520, h: 480 },
  { w: 640, h: 300 },
  { w: 640, h: 300 },
  /** 2 cols × 2 rows of the report grid — taller 1.5 km view */
  { w: 900, h: 520 },
] as const;

const ink = "#1F4E5F";
const paper = "#F7F5F2";
const LOGO = asset("/apps/landplot-mapper/icon-transparent.png");

export type ReportInput = {
  name: string;
  referenceNumber?: string;
  notes?: string;
  crs: CoordinateSettings;
  points: PlotPoint[];
  areaSquareMeters?: number | null;
  perimeterMeters?: number | null;
  pictures?: string[];
  fillColor?: string;
  strokeColor?: string;
};

type Props = {
  plot: ReportInput;
  onClose: () => void;
  onToast?: (
    text: string,
    tone?: ToastTone,
    opts?: { durationMs?: number | null },
  ) => void;
};

const VIEW_RADII = [
  { label: "100 m view", meters: 100 },
  { label: "500 m view", meters: 500 },
  { label: "1 km view", meters: 1000 },
  { label: "1.5 km view", meters: 1500 },
] as const;

function polygonCentroid(mapPoints: PlotPoint[]): { lat: number; lng: number } {
  if (!mapPoints.length) return { lat: 9.03, lng: 38.74 };
  if (mapPoints.length < 3) {
    return {
      lat: mapPoints.reduce((s, p) => s + p.y, 0) / mapPoints.length,
      lng: mapPoints.reduce((s, p) => s + p.x, 0) / mapPoints.length,
    };
  }
  let twiceArea = 0;
  let lngSum = 0;
  let latSum = 0;
  for (let i = 0; i < mapPoints.length; i++) {
    const cur = mapPoints[i];
    const next = mapPoints[(i + 1) % mapPoints.length];
    const cross = cur.x * next.y - next.x * cur.y;
    twiceArea += cross;
    lngSum += (cur.x + next.x) * cross;
    latSum += (cur.y + next.y) * cross;
  }
  if (Math.abs(twiceArea) < 1e-14) {
    return {
      lat: mapPoints.reduce((s, p) => s + p.y, 0) / mapPoints.length,
      lng: mapPoints.reduce((s, p) => s + p.x, 0) / mapPoints.length,
    };
  }
  return {
    lat: latSum / (3 * twiceArea),
    lng: lngSum / (3 * twiceArea),
  };
}

function safeFileBase(name: string) {
  const cleaned = name.replace(/[\\/:*?"<>|]+/g, "_").trim();
  return cleaned || "plot";
}

function chunkPictures(pics: string[]): string[][] {
  if (!pics.length) return [];
  if (pics.length <= 2) return [pics];
  const pages: string[][] = [];
  for (let i = 0; i < pics.length; i += 4) {
    pages.push(pics.slice(i, i + 4));
  }
  return pages;
}

function yieldToPaint() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      window.setTimeout(resolve, 40);
    });
  });
}

/** Reuse on-screen cached maps so the PDF matches what the user sees. */
async function mapsForPdf(
  mapPoints: PlotPoint[],
  center: { lat: number; lng: number },
  strokeColor: string,
  fillColor: string,
) {
  const cached = VIEW_RADII.map((view) => getCachedReportMap(view.label)).filter(
    (m): m is NonNullable<typeof m> => !!m?.dataUrl,
  );
  if (cached.length === VIEW_RADII.length) {
    return cached.map((m) => ({
      label: m.label,
      dataUrl: m.dataUrl,
      widthPx: m.widthPx,
      heightPx: m.heightPx,
    }));
  }

  const pts = mapPoints
    .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
    .map((p) => ({ lat: p.y, lng: p.x }));
  const prepared = await prepareReportMaps({
    center,
    points: pts,
    strokeColor,
    fillColor,
    views: VIEW_RADII.map((view, i) => ({
      label: view.label,
      meters: view.meters,
      widthPx: MAP_EXPORT_SIZES[i].w,
      heightPx: MAP_EXPORT_SIZES[i].h,
    })),
  });
  return prepared.map((m) => ({
    label: m.label,
    dataUrl: m.dataUrl,
    widthPx: m.widthPx,
    heightPx: m.heightPx,
  }));
}

function ReportFooter({ logoSrc }: { logoSrc: string }) {
  return (
    <div className="landplot-report-footer flex items-center justify-between gap-2 pt-3 mt-auto border-t border-[#E2DDD4] shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={logoSrc}
          alt="LandPlot Mapper"
          width={40}
          height={40}
          crossOrigin="anonymous"
          className="w-10 h-10 object-contain shrink-0 bg-white"
          style={{ imageRendering: "auto" }}
        />
        <div className="min-w-0">
          <p className="text-[13px] font-bold leading-tight" style={{ color: ink }}>
            LandPlot Mapper
          </p>
          <p
            className="text-[11px] font-semibold leading-tight"
            style={{ color: ink }}
          >
            {reportSourceCaption()}
          </p>
        </div>
      </div>
      <span className="text-[10px] opacity-60 shrink-0">landplot-mapper.pages.dev</span>
    </div>
  );
}

/**
 * Phone/PC Generate report flow for web:
 * 1) open map until clear, 2) compose report pages, 3) Save sharp PDF.
 */
export default function PlotReportView({ plot, onClose, onToast }: Props) {
  const [phase, setPhase] = useState<"map" | "report">("map");
  const [status, setStatus] = useState(
    "The map is loading. The report starts when the picture is clear.",
  );
  const [pdfBusy, setPdfBusy] = useState(false);
  const coverRef = useRef<HTMLDivElement | null>(null);
  const photoPageRefs = useRef<(HTMLDivElement | null)[]>([]);

  const mapPoints = useMemo(
    () => pointsForMap(plot.points, plot.crs),
    [plot.points, plot.crs],
  );
  const verts = useMemo(
    () => toWgs84Vertices(plot.points, plot.crs),
    [plot.points, plot.crs],
  );
  const assessed = useMemo(
    () => assessFromCrs(plot.points, plot.crs),
    [plot.points, plot.crs],
  );
  const sides = useMemo(
    () => sideLengths(plot.points, plot.crs),
    [plot.points, plot.crs],
  );
  const center = useMemo(() => polygonCentroid(mapPoints), [mapPoints]);
  const geographic = isGeographic(plot.crs);
  const area = plot.areaSquareMeters ?? assessed.areaSquareMeters;
  const peri = plot.perimeterMeters ?? assessed.perimeterMeters;
  const title = plot.name.trim() || "Untitled plot";
  const fill = plot.fillColor || "rgba(31, 78, 95, 0.4)";
  const stroke = plot.strokeColor || ink;
  const pictures = (plot.pictures ?? []).filter(Boolean);
  const photoPages = useMemo(() => chunkPictures(pictures), [pictures]);

  const [logoDataUrl, setLogoDataUrl] = useState<string>(LOGO);

  // Rasterize logo onto an opaque canvas so the PDF footer stays crisp.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const img = new Image();
        img.crossOrigin = "anonymous";
        const loaded = new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error("logo load failed"));
        });
        img.src = LOGO;
        await loaded;
        if (cancelled) return;
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, size, size);
        const scale = Math.min(size / img.naturalWidth, size / img.naturalHeight);
        const w = img.naturalWidth * scale;
        const h = img.naturalHeight * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        const dataUrl = canvas.toDataURL("image/png");
        canvas.width = 0;
        canvas.height = 0;
        if (!cancelled && dataUrl.startsWith("data:")) setLogoDataUrl(dataUrl);
      } catch {
        /* keep asset path fallback */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Warm all four hybrid maps in parallel as soon as the report page opens.
  useEffect(() => {
    if (phase !== "report") return;
    const pts = mapPoints
      .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
      .map((p) => ({ lat: p.y, lng: p.x }));
    void prepareReportMaps({
      center,
      points: pts,
      strokeColor: stroke,
      fillColor: fill,
      views: VIEW_RADII.map((view, i) => ({
        label: view.label,
        meters: view.meters,
        widthPx: MAP_EXPORT_SIZES[i].w,
        heightPx: MAP_EXPORT_SIZES[i].h,
      })),
    }).then(() => setStatus(""));
  }, [phase, mapPoints, center, stroke, fill]);

  useEffect(() => {
    clearReportMapCache();
    setStatus(
      "The map is loading. The report starts when the picture is clear.",
    );
    const t = window.setTimeout(() => {
      setPhase("report");
      setStatus("Loading map views…");
    }, 1800);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (phase !== "report") return;
    setStatus("Loading map views…");
    const t = window.setTimeout(() => setStatus(""), 6000);
    return () => window.clearTimeout(t);
  }, [phase]);

  const savePdf = async () => {
    if (pdfBusy || phase !== "report") return;
    setPdfBusy(true);
    await showWebInterstitial({ force: true });
    setStatus("Building a clean PDF…");
    await yieldToPaint();

    try {
      const maps = await mapsForPdf(mapPoints, center, stroke, fill);
      const logo = logoDataUrl.startsWith("data:") ? logoDataUrl : undefined;

      const blob = await buildReportPdfBlob({
        title,
        referenceNumber: plot.referenceNumber,
        notes: plot.notes,
        crsLabel: describeCrs(plot.crs),
        geographic,
        areaSquareMeters: area ?? null,
        perimeterMeters: peri ?? null,
        pointCount: plot.points.length,
        picturesCount: pictures.length,
        vertices: verts.map((v) => ({
          name: v.name,
          enteredX: v.enteredX,
          enteredY: v.enteredY,
          latitude: v.latitude,
          longitude: v.longitude,
        })),
        sides: sides.map((s) => ({
          label: s.label,
          meters: s.meters,
        })),
        maps,
        pictures,
        logoDataUrl: logo,
        sourceCaption: reportSourceCaption(),
      });

      const fileName = `${safeFileBase(title)}-report.pdf`;
      let folderResult: Awaited<ReturnType<typeof saveBlobToDownloadFolder>>;
      try {
        folderResult = await saveBlobToDownloadFolder(blob, fileName);
      } catch {
        folderResult = { status: "unsupported" };
      }
      if (folderResult.status === "saved") {
        // Browsers cannot open File Explorer like Chrome's download shelf.
        onToast?.(
          `PDF saved to “${folderResult.folderName}”.`,
          "success",
        );
        setStatus("");
        return;
      }
      if (folderResult.status === "cancelled") {
        onToast?.("Save cancelled.", "info");
        setStatus("");
        return;
      }
      if (folderResult.status === "denied") {
        onToast?.(folderResult.message, "error");
        setStatus("");
        return;
      }

      const file = new File([blob], fileName, { type: "application/pdf" });
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
        share?: (data: ShareData) => Promise<void>;
      };
      if (typeof nav.share === "function" && nav.canShare?.({ files: [file] })) {
        try {
          await nav.share({ files: [file], title: fileName });
        } catch (err) {
          if (!(err instanceof DOMException && err.name === "AbortError")) {
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = fileName;
            a.click();
            URL.revokeObjectURL(url);
          }
        }
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(url);
      }
      onToast?.("PDF downloaded.", "success");
      setStatus("");
    } catch (err) {
      onToast?.(
        err instanceof Error ? err.message : "Could not create the PDF.",
        "error",
      );
      setStatus("");
    } finally {
      setPdfBusy(false);
    }
  };

  const printReport = () => {
    window.print();
    onToast?.("Print dialog opened.", "info");
  };

  const coordsTable = (
    <div className="overflow-hidden rounded-lg border border-[#E2DDD4] bg-white">
      <p
        className="px-2 py-1.5 text-[12px] font-bold border-b border-[#E2DDD4]"
        style={{ background: `${ink}12` }}
      >
        Original coordinates
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-[11px] border-collapse">
          <thead style={{ background: `${ink}08` }}>
            <tr>
              <th className="p-1.5 text-left border border-[#E2DDD4]">Point</th>
              <th className="p-1.5 text-left border border-[#E2DDD4]">
                {geographic ? "Longitude" : "Easting"}
              </th>
              <th className="p-1.5 text-left border border-[#E2DDD4]">
                {geographic ? "Latitude" : "Northing"}
              </th>
              <th className="p-1.5 text-left border border-[#E2DDD4]">Lat</th>
              <th className="p-1.5 text-left border border-[#E2DDD4]">Lon</th>
            </tr>
          </thead>
          <tbody>
            {verts.map((v, i) => (
              <tr key={plot.points[i]?.id ?? i}>
                <td className="p-1.5 border border-[#E2DDD4]">{v.name}</td>
                <td className="p-1.5 border border-[#E2DDD4]">
                  {geographic ? v.enteredX.toFixed(8) : v.enteredX.toFixed(4)}
                </td>
                <td className="p-1.5 border border-[#E2DDD4]">
                  {geographic ? v.enteredY.toFixed(8) : v.enteredY.toFixed(4)}
                </td>
                <td className="p-1.5 border border-[#E2DDD4]">
                  {Number.isFinite(v.latitude) ? v.latitude.toFixed(6) : "—"}
                </td>
                <td className="p-1.5 border border-[#E2DDD4]">
                  {Number.isFinite(v.longitude) ? v.longitude.toFixed(6) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const detailsBlock = (
    <div className="rounded-lg border border-[#E2DDD4] bg-white p-3 space-y-2 text-[13px]">
      <p className="font-bold text-[14px]">{describeCrs(plot.crs)}</p>
      <p>
        Area{" "}
        {area != null
          ? `${area.toFixed(2)} m² (${(area / 10000).toFixed(4)} ha)`
          : "—"}
      </p>
      <p>Perimeter {peri != null ? `${peri.toFixed(2)} m` : "—"}</p>
      <p>Points: {verts.length}</p>
      <p>Notes: {plot.notes?.trim() ? plot.notes : "—"}</p>
      <p>
        Pictures:{" "}
        {pictures.length
          ? `${pictures.length}. They follow on the next page(s).`
          : "none attached"}
      </p>
    </div>
  );

  const sidesTable = (
    <div className="overflow-hidden rounded-lg border border-[#E2DDD4] bg-white">
      <p
        className="px-2 py-1 text-[11px] font-bold border-b border-[#E2DDD4]"
        style={{ background: `${ink}12` }}
      >
        Side lengths
      </p>
      {sides.length === 0 ? (
        <p className="p-2 text-[11px] opacity-70">Need at least two points.</p>
      ) : (
        <table className="w-full text-[11px] border-collapse">
          <tbody>
            {sides.map((s) => (
              <tr key={s.label}>
                <td className="p-1.5 border border-[#E2DDD4]">{s.label}</td>
                <td className="p-1.5 text-right border border-[#E2DDD4]">
                  {s.meters.toFixed(2)} m
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[10060] flex flex-col"
      style={{ background: paper, color: ink }}
    >
      <header
        className="shrink-0 text-white px-3 py-3 flex items-center gap-2 print:hidden"
        style={{ background: ink }}
      >
        <ActionButton
          onClick={onClose}
          className="w-10 h-10 rounded-full flex items-center justify-center"
          aria-label="Close report"
          title="Close report"
        >
          <Icon icon="mdi:close" className="w-6 h-6" />
        </ActionButton>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-[15px] truncate">{title}</p>
          <p className="text-[11px] opacity-80">
            {phase === "map"
              ? "Preparing report…"
              : status
                ? "Loading map views…"
                : "Plot report"}
          </p>
        </div>
        {phase === "report" ? (
          <>
            <ActionButton
              disabled={pdfBusy}
              onClick={() => savePdf()}
              className="w-10 h-10 rounded-full flex items-center justify-center"
              title="Save PDF"
              busyLabel=""
            >
              <Icon icon="mdi:file-pdf-box" className="w-6 h-6" />
            </ActionButton>
            <ActionButton
              disabled={pdfBusy}
              onClick={printReport}
              className="w-10 h-10 rounded-full flex items-center justify-center"
              title="Print"
            >
              <Icon icon="mdi:printer-outline" className="w-6 h-6" />
            </ActionButton>
          </>
        ) : null}
      </header>

      {pdfBusy ? (
        <div className="absolute inset-0 z-[30] bg-black/45 flex items-center justify-center p-4 print:hidden">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-xl p-5 flex items-center gap-3">
            <Icon
              icon="mdi:loading"
              className="w-8 h-8 animate-spin shrink-0"
              style={{ color: ink }}
            />
            <div className="min-w-0">
              <p className="font-bold text-[15px]">Generating PDF…</p>
              <p className="text-[12px] opacity-70 mt-0.5">
                Building the report layout with labeled maps. Please wait.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {phase === "map" ? (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 min-h-0">
            {mapPoints.length ? (
              <PlotGoogleMap
                points={mapPoints}
                mode="wgs84"
                fill
                height="100%"
                fillColor={fill}
                strokeColor={stroke}
                initialCenter={center}
                initialZoom={16}
              />
            ) : (
              <div className="h-full flex items-center justify-center p-6 text-center text-[14px]">
                No mapable coordinates for this report.
              </div>
            )}
          </div>
          <p className="shrink-0 px-4 py-3 text-[13px] bg-white border-t border-[#E2DDD4]">
            {status}
          </p>
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto">
          {status ? (
            <p className="px-4 py-3 text-[13px] bg-white border-b border-[#E2DDD4] print:hidden">
              {status}
            </p>
          ) : null}

          <div className="p-4 max-w-4xl mx-auto pb-16 space-y-6">
            {/* —— PAGE 1 (cover) —— */}
            <div
              ref={coverRef}
              className="landplot-report-page bg-white rounded-xl border border-[#E2DDD4] p-4 space-y-3 flex flex-col min-h-[1000px]"
            >
              <div className="text-center space-y-1">
                <p className="text-[13px] font-bold tracking-wide opacity-80">
                  LandPlot Mapper
                </p>
                <h1 className="text-[22px] font-bold" style={{ color: ink }}>
                  Report for {title}
                </h1>
                {plot.referenceNumber ? (
                  <p className="text-[13px]">{plot.referenceNumber}</p>
                ) : null}
              </div>

              {/* Full-width coords so every point is visible (PDF cannot scroll). */}
              <div className="min-w-0">{coordsTable}</div>
              <div className="grid gap-3 md:grid-cols-2 items-start">
                <div className="space-y-2 min-w-0">{detailsBlock}</div>
                <div className="space-y-2 min-w-0">{sidesTable}</div>
              </div>

              <div className="landplot-report-map-grid">
                <div className="landplot-report-map-cell landplot-report-map-100">
                  <ReportMapPanel
                    points={mapPoints}
                    center={center}
                    radiusMeters={VIEW_RADII[0].meters}
                    label={VIEW_RADII[0].label}
                    fillColor={fill}
                    strokeColor={stroke}
                    mapHeight="100%"
                    className="h-full"
                    exportWidth={MAP_EXPORT_SIZES[0].w}
                    exportHeight={MAP_EXPORT_SIZES[0].h}
                  />
                </div>
                <div className="landplot-report-map-cell landplot-report-map-500">
                  <ReportMapPanel
                    points={mapPoints}
                    center={center}
                    radiusMeters={VIEW_RADII[1].meters}
                    label={VIEW_RADII[1].label}
                    fillColor={fill}
                    strokeColor={stroke}
                    mapHeight="100%"
                    className="h-full"
                    exportWidth={MAP_EXPORT_SIZES[1].w}
                    exportHeight={MAP_EXPORT_SIZES[1].h}
                  />
                </div>
                <div className="landplot-report-map-cell landplot-report-map-1k">
                  <ReportMapPanel
                    points={mapPoints}
                    center={center}
                    radiusMeters={VIEW_RADII[2].meters}
                    label={VIEW_RADII[2].label}
                    fillColor={fill}
                    strokeColor={stroke}
                    mapHeight="100%"
                    className="h-full"
                    exportWidth={MAP_EXPORT_SIZES[2].w}
                    exportHeight={MAP_EXPORT_SIZES[2].h}
                  />
                </div>
                <div className="landplot-report-map-cell landplot-report-map-15k">
                  <ReportMapPanel
                    points={mapPoints}
                    center={center}
                    radiusMeters={VIEW_RADII[3].meters}
                    label={VIEW_RADII[3].label}
                    fillColor={fill}
                    strokeColor={stroke}
                    mapHeight="100%"
                    className="h-full"
                    exportWidth={MAP_EXPORT_SIZES[3].w}
                    exportHeight={MAP_EXPORT_SIZES[3].h}
                  />
                </div>
              </div>

              <ReportFooter logoSrc={logoDataUrl} />
            </div>

            {/* —— PHOTO PAGES —— */}
            {photoPages.map((group, pageIndex) => {
              const layout =
                group.length <= 1
                  ? "full"
                  : group.length === 2
                    ? "half"
                    : "quarters";
              return (
                <div
                  key={`photo-page-${pageIndex}`}
                  ref={(el) => {
                    photoPageRefs.current[pageIndex] = el;
                  }}
                  className="landplot-report-page landplot-report-pictures bg-white rounded-xl border border-[#E2DDD4] p-4 flex flex-col min-h-[1000px]"
                >
                  <h2 className="font-bold text-[14px] mb-3">
                    Pictures
                    {photoPages.length > 1
                      ? ` · page ${pageIndex + 1} of ${photoPages.length}`
                      : ""}
                  </h2>
                  <div
                    className={
                      layout === "full"
                        ? "flex-1 grid grid-cols-1 min-h-[780px]"
                        : layout === "half"
                          ? "flex-1 grid grid-cols-1 grid-rows-2 gap-3 min-h-[780px]"
                          : "flex-1 grid grid-cols-2 grid-rows-2 gap-3 min-h-[780px]"
                    }
                  >
                    {group.map((src, i) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={`${pageIndex}-${i}`}
                        src={src}
                        alt={`Picture ${pageIndex * 4 + i + 1}`}
                        className="w-full h-full object-cover rounded-lg border border-[#E2DDD4] bg-[#f0f0f0]"
                      />
                    ))}
                  </div>
                  <ReportFooter logoSrc={logoDataUrl} />
                </div>
              );
            })}

            <div className="flex flex-wrap gap-2 print:hidden pt-2">
              <ActionButton
                disabled={pdfBusy}
                onClick={() => savePdf()}
                className="h-11 px-4 rounded-xl text-white text-[13px] font-semibold inline-flex items-center gap-2"
                style={{ background: ink }}
                title="Save PDF"
                busyLabel="Generating PDF…"
              >
                <Icon icon="mdi:file-pdf-box" className="w-5 h-5" />
                Save PDF
              </ActionButton>
              <ActionButton
                disabled={pdfBusy}
                onClick={printReport}
                className="h-11 px-4 rounded-xl border text-[13px] font-semibold inline-flex items-center gap-2"
                style={{ borderColor: ink, color: ink }}
                title="Print"
              >
                <Icon icon="mdi:printer-outline" className="w-5 h-5" />
                Print
              </ActionButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
