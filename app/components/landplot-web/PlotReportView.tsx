"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import type { CoordinateSettings } from "@/lib/landplot-web/crs";
import { describeCrs, isGeographic } from "@/lib/landplot-web/crs";
import type { PlotPoint } from "@/lib/landplot-web/geometry";
import { assessFromCrs, sideLengths } from "@/lib/landplot-web/geometry";
import { pointsForMap, toWgs84Vertices } from "@/lib/landplot-web/transform";
import { asset } from "@/lib/paths";
import PlotGoogleMap from "./PlotGoogleMap";
import ReportMapPanel from "./ReportMapPanel";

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
  onToast?: (text: string, tone?: "success" | "info" | "warn" | "error") => void;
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

/** Leaflet uses translate3d; html2canvas often misplaces tiles unless converted. */
function fixLeafletTransforms(root: ParentNode) {
  const nodes = root.querySelectorAll<HTMLElement>(
    ".leaflet-map-pane, .leaflet-tile-container, .leaflet-tile, .leaflet-marker-icon, .leaflet-marker-shadow, .leaflet-overlay-pane svg, .leaflet-zoom-animated",
  );
  nodes.forEach((el) => {
    const transform = el.style.transform || "";
    if (!transform || transform === "none") return;
    const m3 = transform.match(
      /translate3d\(\s*(-?[\d.]+)px\s*,\s*(-?[\d.]+)px/i,
    );
    const m2 = transform.match(
      /translate\(\s*(-?[\d.]+)px\s*,\s*(-?[\d.]+)px/i,
    );
    const match = m3 || m2;
    if (!match) return;
    const dx = parseFloat(match[1]);
    const dy = parseFloat(match[2]);
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    const left = parseFloat(el.style.left || "0") || 0;
    const top = parseFloat(el.style.top || "0") || 0;
    el.style.transform = "none";
    el.style.left = `${left + dx}px`;
    el.style.top = `${top + dy}px`;
  });
}

function safeCanvasDataUrl(
  canvas: HTMLCanvasElement,
  type = "image/png",
  quality?: number,
): string | null {
  try {
    return canvas.toDataURL(type, quality);
  } catch {
    // Tainted canvas (cross-origin tiles without CORS).
    return null;
  }
}

/** Load a tile via CORS so drawing it does not taint the snapshot canvas. */
function loadCorsImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Snapshot a Leaflet container by redrawing CORS tiles + overlays.
 * Returns null if the canvas would be tainted / empty of basemap.
 */
async function snapshotLeafletContainer(
  mapEl: HTMLElement,
  scale = 2,
): Promise<HTMLCanvasElement | null> {
  const rect = mapEl.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.scale(scale, scale);
  ctx.fillStyle = "#e8eef1";
  ctx.fillRect(0, 0, w, h);

  let drewTile = false;

  const tiles = Array.from(
    mapEl.querySelectorAll<HTMLImageElement>(".leaflet-tile-pane img"),
  );
  for (const node of tiles) {
    const r = node.getBoundingClientRect();
    const x = r.left - rect.left;
    const y = r.top - rect.top;
    if (r.width < 1 || r.height < 1 || !node.src) continue;
    const corsImg = await loadCorsImage(node.src);
    if (!corsImg) continue;
    try {
      ctx.drawImage(corsImg, x, y, r.width, r.height);
      drewTile = true;
    } catch {
      /* skip */
    }
  }

  // Vector overlays (preferCanvas polygons/markers).
  const canvases = Array.from(
    mapEl.querySelectorAll<HTMLCanvasElement>(".leaflet-overlay-pane canvas"),
  );
  for (const node of canvases) {
    const r = node.getBoundingClientRect();
    const x = r.left - rect.left;
    const y = r.top - rect.top;
    if (r.width < 1 || r.height < 1) continue;
    try {
      ctx.drawImage(node, x, y, r.width, r.height);
    } catch {
      /* tainted overlay — skip */
    }
  }

  const svgs = Array.from(
    mapEl.querySelectorAll<SVGElement>(".leaflet-overlay-pane svg"),
  );
  for (const node of svgs) {
    const r = node.getBoundingClientRect();
    const x = r.left - rect.left;
    const y = r.top - rect.top;
    if (r.width < 1 || r.height < 1) continue;
    try {
      const xml = new XMLSerializer().serializeToString(node);
      const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const img = await loadCorsImage(url);
      URL.revokeObjectURL(url);
      if (img) ctx.drawImage(img, x, y, r.width, r.height);
    } catch {
      /* ignore */
    }
  }

  // Ensure export won't throw later.
  if (!safeCanvasDataUrl(canvas)) return null;
  if (!drewTile && canvases.length === 0 && svgs.length === 0) return null;
  return canvas;
}

/** Swap live Leaflet maps for static images that match the screen. */
async function replaceMapsWithSnapshots(
  root: HTMLElement,
): Promise<() => void> {
  const maps = Array.from(
    root.querySelectorAll<HTMLElement>(".leaflet-container"),
  );
  const undo: Array<() => void> = [];

  for (const mapEl of maps) {
    const w = mapEl.offsetWidth;
    const h = mapEl.offsetHeight;
    if (w < 8 || h < 8) continue;
    const snap = await snapshotLeafletContainer(mapEl, 2);
    const dataUrl = snap ? safeCanvasDataUrl(snap) : null;
    if (!dataUrl) continue;

    const img = document.createElement("img");
    img.alt = "";
    img.src = dataUrl;
    img.width = w;
    img.height = h;
    img.style.cssText = `display:block;width:${w}px;height:${h}px;object-fit:fill;`;
    try {
      await img.decode();
    } catch {
      /* continue */
    }
    const holder = document.createElement("div");
    holder.style.cssText = `width:${w}px;height:${h}px;overflow:hidden;background:#e8eef1;`;
    holder.appendChild(img);
    const parent = mapEl.parentElement;
    if (!parent) continue;
    parent.replaceChild(holder, mapEl);
    undo.push(() => {
      try {
        parent.replaceChild(mapEl, holder);
      } catch {
        /* ignore */
      }
    });
  }

  return () => {
    for (let i = undo.length - 1; i >= 0; i--) undo[i]();
  };
}

/** Slice a tall canvas across A4 pages at full readable width. */
function addCanvasAsPdfPages(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  pdf: any,
  canvas: HTMLCanvasElement,
  margin: number,
  pageW: number,
  pageH: number,
  firstPage: boolean,
) {
  const usableW = pageW - margin * 2;
  const usableH = pageH - margin * 2;
  const pageHeightPx = (usableH / usableW) * canvas.width;
  let srcY = 0;
  let isFirst = firstPage;

  while (srcY < canvas.height - 1) {
    const sliceH = Math.min(pageHeightPx, canvas.height - srcY);
    const slice = document.createElement("canvas");
    slice.width = canvas.width;
    slice.height = Math.max(1, Math.ceil(sliceH));
    const ctx = slice.getContext("2d");
    if (!ctx) break;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, slice.width, slice.height);
    ctx.drawImage(
      canvas,
      0,
      srcY,
      canvas.width,
      sliceH,
      0,
      0,
      canvas.width,
      sliceH,
    );
    const hMm = (slice.height / canvas.width) * usableW;
    const dataUrl =
      safeCanvasDataUrl(slice, "image/jpeg", 0.92) ||
      safeCanvasDataUrl(slice, "image/png");
    if (!dataUrl) {
      throw new Error(
        "Could not export the report image. Try again after the maps finish loading.",
      );
    }
    if (!isFirst) pdf.addPage();
    const fmt = dataUrl.startsWith("data:image/png") ? "PNG" : "JPEG";
    pdf.addImage(dataUrl, fmt, margin, margin, usableW, hMm, undefined, "FAST");
    srcY += sliceH;
    isFirst = false;
  }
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

  // Rasterize logo onto an opaque canvas so jsPDF/html2canvas never clip transparency.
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
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    setStatus(
      "The map is loading. The report starts when the picture is clear.",
    );
    const t = window.setTimeout(() => {
      setPhase("report");
      setStatus("Waiting for the report map views to finish loading…");
    }, 4500);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (phase !== "report") return;
    setStatus("Waiting for the report map views to finish loading…");
    const t = window.setTimeout(() => setStatus(""), 4000);
    return () => window.clearTimeout(t);
  }, [phase]);

  const captureElement = async (
    el: HTMLElement,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    html2canvas: (node: HTMLElement, opts?: any) => Promise<HTMLCanvasElement>,
  ) => {
    return html2canvas(el, {
      scale: 2,
      useCORS: true,
      // Never taint the capture canvas — that breaks toDataURL / Save PDF.
      allowTaint: false,
      backgroundColor: "#ffffff",
      logging: false,
      imageTimeout: 15000,
      foreignObjectRendering: false,
      scrollX: 0,
      scrollY: 0,
      onclone: (_doc: Document, cloned: HTMLElement) => {
        fixLeafletTransforms(cloned);
        cloned.style.boxShadow = "none";
        cloned.style.borderRadius = "0";
        cloned.querySelectorAll<HTMLElement>(".landplot-report-page").forEach(
          (page) => {
            page.style.boxShadow = "none";
            page.style.borderRadius = "0";
          },
        );
      },
    });
  };

  const savePdf = async () => {
    if (pdfBusy || phase !== "report") return;
    setPdfBusy(true);
    setStatus("");
    // Paint the spinner before heavy canvas work blocks the main thread.
    await yieldToPaint();

    let restoreMaps: (() => void) | null = null;
    try {
      const html2canvas = (await import("html2canvas")).default;
      const { jsPDF } = await import("jspdf");
      const cover = coverRef.current;
      if (!cover) throw new Error("Report cover is not ready.");

      cover.scrollIntoView({ block: "nearest" });
      await yieldToPaint();

      // Snapshot maps exactly as shown on screen, then capture the page.
      restoreMaps = await replaceMapsWithSnapshots(cover);
      await yieldToPaint();

      const coverCanvas = await captureElement(cover, html2canvas);
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
        compress: true,
      });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 8;

      addCanvasAsPdfPages(pdf, coverCanvas, margin, pageW, pageH, true);

      for (let i = 0; i < photoPages.length; i++) {
        const el = photoPageRefs.current[i];
        if (!el) continue;
        el.scrollIntoView({ block: "nearest" });
        await yieldToPaint();
        const canvas = await captureElement(el, html2canvas);
        addCanvasAsPdfPages(pdf, canvas, margin, pageW, pageH, false);
      }

      // Restore maps before Save As so the UI looks right again.
      try {
        restoreMaps?.();
      } catch {
        /* ignore */
      }
      restoreMaps = null;

      const fileName = `${safeFileBase(title)}-report.pdf`;
      const blob = pdf.output("blob");

      const w = window as Window & {
        showSaveFilePicker?: (opts: unknown) => Promise<FileSystemFileHandle>;
      };
      if (typeof w.showSaveFilePicker === "function") {
        try {
          const handle = await w.showSaveFilePicker({
            suggestedName: fileName,
            types: [
              {
                description: "PDF",
                accept: { "application/pdf": [".pdf"] },
              },
            ],
          });
          const writable = await handle.createWritable();
          await writable.write(blob);
          await writable.close();
          onToast?.("PDF saved.", "success");
          return;
        } catch (err) {
          if (err instanceof DOMException && err.name === "AbortError") {
            onToast?.("Save cancelled.", "info");
            return;
          }
        }
      }

      pdf.save(fileName);
      onToast?.("PDF downloaded.", "success");
    } catch (err) {
      onToast?.(
        err instanceof Error ? err.message : "Could not create the PDF.",
        "error",
      );
    } finally {
      try {
        restoreMaps?.();
      } catch {
        /* ignore */
      }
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
                Capturing the report as shown on screen. Please wait.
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
    </div>
  );
}
