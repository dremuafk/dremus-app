"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import type { CoordinateSettings } from "@/lib/landplot-web/crs";
import { describeCrs, isGeographic } from "@/lib/landplot-web/crs";
import type { PlotPoint } from "@/lib/landplot-web/geometry";
import { assessFromCrs, sideLengths } from "@/lib/landplot-web/geometry";
import { pointsForMap, toWgs84Vertices } from "@/lib/landplot-web/transform";
import { buildReportPdfBlob } from "@/lib/landplot-web/build-report-pdf";
import {
  listExportFolderFiles,
  openExportFolder,
  openExportFolderFile,
  saveBlobToDownloadFolder,
  type ExportFolderListing,
} from "@/lib/landplot-web/download-folder";
import {
  clearReportMapCache,
  getCachedReportMap,
  prepareReportMaps,
} from "@/lib/landplot-web/static-map";
import { asset } from "@/lib/paths";
import type { ToastAction, ToastTone } from "./AppToast";
import PlotGoogleMap from "./PlotGoogleMap";
import ReportMapPanel from "./ReportMapPanel";

const MAP_EXPORT_SIZES = [
  { w: 520, h: 480 },
  { w: 640, h: 300 },
  { w: 640, h: 300 },
  { w: 800, h: 280 },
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

type ToastOpts = {
  durationMs?: number | null;
  actions?: ToastAction[];
};

type Props = {
  plot: ReportInput;
  onClose: () => void;
  onToast?: (text: string, tone?: ToastTone, opts?: ToastOpts) => void;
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
        <span className="text-[13px] font-bold truncate" style={{ color: ink }}>
          LandPlot Mapper
        </span>
      </div>
      <span className="text-[10px] opacity-60 shrink-0">dremuafk.github.io</span>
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
  const [folderListing, setFolderListing] =
    useState<ExportFolderListing | null>(null);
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
      if (folderListing) {
        setFolderListing(null);
        return;
      }
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, folderListing]);

  // Warm all four satellite maps in parallel as soon as the report page opens.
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
      setStatus("Loading satellite map views…");
    }, 1800);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (phase !== "report") return;
    setStatus("Loading satellite map views…");
    const t = window.setTimeout(() => setStatus(""), 6000);
    return () => window.clearTimeout(t);
  }, [phase]);

  const showFolderBrowser = async () => {
    const listing = await listExportFolderFiles();
    if (!listing) {
      onToast?.(
        "Could not open the save folder. Check Settings → Save location.",
        "warn",
      );
      return;
    }
    setFolderListing(listing);
  };

  const savePdf = async () => {
    if (pdfBusy || phase !== "report") return;
    setPdfBusy(true);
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
      });

      const fileName = `${safeFileBase(title)}-report.pdf`;
      const folderResult = await saveBlobToDownloadFolder(blob, fileName);
      if (folderResult.status === "saved") {
        onToast?.(
          `PDF saved successfully to “${folderResult.folderName}”.`,
          "success",
          {
            durationMs: null,
            actions: [
              {
                label: "Dismiss",
                kind: "ghost",
                onClick: () => undefined,
              },
              {
                label: "Open folder",
                kind: "primary",
                onClick: () => {
                  void openExportFolder().then((result) => {
                    if (result === "opened") return;
                    if (result === "browse" || result === "cancelled") {
                      void showFolderBrowser();
                      return;
                    }
                    void showFolderBrowser();
                  });
                },
              },
            ],
          },
        );
        setStatus("");
        return;
      }
      if (folderResult.status === "cancelled") {
        onToast?.("Save cancelled.", "info");
        setStatus("");
        return;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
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
      <div className="landplot-report-coords-scroll overflow-x-auto max-h-[280px]">
        <table className="w-full text-[11px]">
          <thead style={{ background: `${ink}08` }}>
            <tr>
              <th className="p-1.5 text-left">Point</th>
              <th className="p-1.5 text-left">
                {geographic ? "Longitude" : "Easting"}
              </th>
              <th className="p-1.5 text-left">
                {geographic ? "Latitude" : "Northing"}
              </th>
              <th className="p-1.5 text-left">Lat</th>
              <th className="p-1.5 text-left">Lon</th>
            </tr>
          </thead>
          <tbody>
            {verts.map((v, i) => (
              <tr
                key={plot.points[i]?.id ?? i}
                className="border-t border-[#E2DDD4]"
              >
                <td className="p-1.5">{v.name}</td>
                <td className="p-1.5">
                  {geographic ? v.enteredX.toFixed(8) : v.enteredX.toFixed(4)}
                </td>
                <td className="p-1.5">
                  {geographic ? v.enteredY.toFixed(8) : v.enteredY.toFixed(4)}
                </td>
                <td className="p-1.5">
                  {Number.isFinite(v.latitude) ? v.latitude.toFixed(6) : "—"}
                </td>
                <td className="p-1.5">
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
        <table className="w-full text-[11px]">
          <tbody>
            {sides.map((s) => (
              <tr key={s.label} className="border-t border-[#E2DDD4]">
                <td className="p-1.5">{s.label}</td>
                <td className="p-1.5 text-right">{s.meters.toFixed(2)} m</td>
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
        <button
          type="button"
          onClick={onClose}
          className="w-10 h-10 rounded-full flex items-center justify-center"
          aria-label="Close report"
        >
          <Icon icon="mdi:close" className="w-6 h-6" />
        </button>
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
            <button
              type="button"
              disabled={pdfBusy}
              onClick={() => void savePdf()}
              className="w-10 h-10 rounded-full flex items-center justify-center disabled:opacity-40"
              title="Save PDF"
            >
              <Icon icon="mdi:file-pdf-box" className="w-6 h-6" />
            </button>
            <button
              type="button"
              disabled={pdfBusy}
              onClick={printReport}
              className="w-10 h-10 rounded-full flex items-center justify-center disabled:opacity-40"
              title="Print"
            >
              <Icon icon="mdi:printer-outline" className="w-6 h-6" />
            </button>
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

              <div className="grid gap-3 md:grid-cols-2 items-start">
                <div className="space-y-2 min-w-0">{coordsTable}</div>
                <div className="space-y-2 min-w-0">
                  {detailsBlock}
                  {sidesTable}
                </div>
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
                    mapHeight="200px"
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
                    mapHeight="200px"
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
                    mapHeight="260px"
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
              <button
                type="button"
                disabled={pdfBusy}
                onClick={() => void savePdf()}
                className="h-11 px-4 rounded-xl text-white text-[13px] font-semibold inline-flex items-center gap-2 disabled:opacity-40"
                style={{ background: ink }}
              >
                <Icon icon="mdi:file-pdf-box" className="w-5 h-5" />
                {pdfBusy ? "Generating PDF…" : "Save PDF"}
              </button>
              <button
                type="button"
                disabled={pdfBusy}
                onClick={printReport}
                className="h-11 px-4 rounded-xl border text-[13px] font-semibold inline-flex items-center gap-2 disabled:opacity-40"
                style={{ borderColor: ink, color: ink }}
              >
                <Icon icon="mdi:printer-outline" className="w-5 h-5" />
                Print
              </button>
            </div>
          </div>
        </div>
      )}

      {folderListing ? (
        <div className="fixed inset-0 z-[11000] bg-black/45 flex items-end sm:items-center justify-center p-3 print:hidden">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl overflow-hidden max-h-[80vh] flex flex-col">
            <div className="px-4 py-3 border-b border-[#E2DDD4] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold text-[15px]">Save folder</p>
                <p className="text-[12px] opacity-70 truncate">
                  {folderListing.folderName}
                </p>
              </div>
              <button
                type="button"
                className="text-[13px] opacity-70 shrink-0"
                onClick={() => setFolderListing(null)}
              >
                Close
              </button>
            </div>
            <p className="px-4 pt-3 text-[12px] opacity-70">
              Browsers cannot open File Explorer directly. Open a saved file
              from this list instead.
            </p>
            <ul className="overflow-y-auto p-2 flex-1">
              {folderListing.files.length === 0 ? (
                <li className="px-3 py-4 text-[13px] opacity-70">
                  No files in this folder yet.
                </li>
              ) : (
                folderListing.files.map((file) => {
                  const isLatest =
                    file.name === folderListing.lastSavedFileName;
                  return (
                    <li key={file.name}>
                      <button
                        type="button"
                        disabled={file.kind !== "file"}
                        onClick={() => {
                          void openExportFolderFile(file.name).then((r) => {
                            if (r === "unavailable") {
                              onToast?.(
                                "Could not open that file.",
                                "error",
                              );
                              return;
                            }
                            setFolderListing(null);
                            onToast?.(
                              `Opened “${file.name}”.`,
                              "success",
                            );
                          });
                        }}
                        className="w-full text-left rounded-xl px-3 py-3 flex items-center justify-between gap-2 hover:bg-black/5 disabled:opacity-50"
                      >
                        <span className="min-w-0">
                          <span className="block font-semibold text-[13px] truncate">
                            {file.name}
                          </span>
                          <span className="block text-[11px] opacity-60">
                            {file.kind === "directory"
                              ? "Folder"
                              : isLatest
                                ? "Just saved"
                                : "File"}
                          </span>
                        </span>
                        {file.kind === "file" ? (
                          <Icon
                            icon="mdi:open-in-new"
                            className="w-5 h-5 shrink-0"
                            style={{ color: ink }}
                          />
                        ) : null}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  );
}
