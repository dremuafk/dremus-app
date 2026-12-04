"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@iconify/react";
import type { CoordinateSettings } from "@/lib/landplot-web/crs";
import { describeCrs, isGeographic } from "@/lib/landplot-web/crs";
import type { PlotPoint } from "@/lib/landplot-web/geometry";
import { assessFromCrs, sideLengths } from "@/lib/landplot-web/geometry";
import { pointsForMap, toWgs84Vertices } from "@/lib/landplot-web/transform";
import PlotGoogleMap from "./PlotGoogleMap";
import ReportMapPanel from "./ReportMapPanel";

const ink = "#1F4E5F";
const paper = "#F7F5F2";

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

/**
 * Phone/PC Generate report flow for web:
 * 1) open map until clear, 2) compose report with 4 views + tables,
 * 3) Print / Save PDF / Share.
 */
export default function PlotReportView({ plot, onClose }: Props) {
  const [phase, setPhase] = useState<"map" | "report">("map");
  const [status, setStatus] = useState(
    "The map is loading. The report starts when the picture is clear.",
  );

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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    // Phone/PC: stay on the map (~4s) until the picture is clear, then open report.
    setStatus(
      "The map is loading. The report starts when the picture is clear.",
    );
    const t = window.setTimeout(() => {
      setPhase("report");
      setStatus(
        "Waiting for the report map views to finish loading…",
      );
    }, 4500);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (phase !== "report") return;
    // Extra settle time so the four scale maps paint before print/share.
    setStatus("Waiting for the report map views to finish loading…");
    const t = window.setTimeout(() => {
      setStatus("");
    }, 4000);
    return () => window.clearTimeout(t);
  }, [phase]);

  const printReport = () => {
    window.print();
  };

  const saveReport = async () => {
    const choice = window.confirm(
      "OK = Print / Save as PDF (browser dialog).\nCancel = Download an HTML report file.",
    );
    if (choice) {
      window.print();
      return;
    }
    const html = document.getElementById("landplot-report-sheet")?.innerHTML;
    if (!html) {
      window.alert("The report is not ready yet.");
      return;
    }
    const doc = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${title} — report</title>
<style>
body{font-family:Georgia,serif;color:#1F4E5F;margin:24px}
table{border-collapse:collapse;width:100%;font-size:13px}
th,td{border:1px solid #E2DDD4;padding:6px 8px;text-align:left}
th{background:#1F4E5F12}
img,canvas{max-width:100%}
.landplot-report-map-grid{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:200px 200px 280px;gap:10px;width:100%}
.landplot-report-map-100{grid-column:1;grid-row:1/3}
.landplot-report-map-500{grid-column:2;grid-row:1}
.landplot-report-map-1k{grid-column:2;grid-row:2}
.landplot-report-map-15k{grid-column:1/3;grid-row:3}
.landplot-report-map-cell,.landplot-report-map-cell>div{height:100%;min-height:0}
.landplot-report-pictures{break-before:page;page-break-before:always}
@media print{.print\\:hidden{display:none!important}}
</style></head><body>${html}</body></html>`;
    const blob = new Blob([doc], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${safeFileBase(title)}-report.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const shareReport = async () => {
    const text = [
      title,
      plot.referenceNumber ? `Reference ${plot.referenceNumber}` : "",
      describeCrs(plot.crs),
      area != null
        ? `Area ${area.toFixed(2)} m² (${(area / 10000).toFixed(4)} ha)`
        : "",
      peri != null ? `Perimeter ${peri.toFixed(2)} m` : "",
      plot.notes ? `Notes: ${plot.notes}` : "",
      "",
      "Coordinates (WGS 84 lat, lon):",
      ...verts.map(
        (v) =>
          `${v.name}: ${Number.isFinite(v.latitude) ? v.latitude.toFixed(8) : "—"}, ${Number.isFinite(v.longitude) ? v.longitude.toFixed(8) : "—"}`,
      ),
    ]
      .filter(Boolean)
      .join("\n");

    try {
      if (navigator.share) {
        await navigator.share({ title: `${title} report`, text });
        return;
      }
    } catch {
      /* user cancelled or share failed — fall through */
    }
    try {
      await navigator.clipboard.writeText(text);
      window.alert("Report summary copied to the clipboard.");
    } catch {
      window.alert("Sharing is not available in this browser. Use Save instead.");
    }
  };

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
              disabled={!!status}
              onClick={() => void shareReport()}
              className="w-10 h-10 rounded-full flex items-center justify-center disabled:opacity-40"
              title="Share"
              aria-label="Share"
            >
              <Icon icon="mdi:share-variant-outline" className="w-6 h-6" />
            </button>
            <button
              type="button"
              disabled={!!status}
              onClick={() => void saveReport()}
              className="w-10 h-10 rounded-full flex items-center justify-center disabled:opacity-40"
              title="Save"
              aria-label="Save"
            >
              <Icon icon="mdi:content-save-outline" className="w-6 h-6" />
            </button>
            <button
              type="button"
              disabled={!!status}
              onClick={printReport}
              className="w-10 h-10 rounded-full flex items-center justify-center disabled:opacity-40"
              title="Print"
              aria-label="Print"
            >
              <Icon icon="mdi:printer-outline" className="w-6 h-6" />
            </button>
          </>
        ) : null}
      </header>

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
        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
          {status ? (
            <p className="shrink-0 px-4 py-3 text-[13px] bg-white border-b border-[#E2DDD4] print:hidden">
              {status}
            </p>
          ) : null}
          <div
            id="landplot-report-sheet"
            className="p-4 space-y-4 max-w-4xl mx-auto pb-10 flex-1 landplot-report-print"
          >
            <h1 className="text-[22px] font-bold">{title}</h1>
            {plot.referenceNumber ? (
              <p className="text-[13px]">Reference {plot.referenceNumber}</p>
            ) : null}
            <p className="font-bold text-[14px]">{describeCrs(plot.crs)}</p>
            <p className="text-[13px]">
              Area{" "}
              {area != null
                ? `${area.toFixed(2)} m² (${(area / 10000).toFixed(4)} ha)`
                : "—"}
            </p>
            <p className="text-[13px]">
              Perimeter {peri != null ? `${peri.toFixed(2)} m` : "—"}
            </p>
            {plot.notes ? (
              <p className="text-[13px]">Notes: {plot.notes}</p>
            ) : (
              <p className="text-[13px]">Notes:</p>
            )}
            {plot.pictures && plot.pictures.length ? (
              <p className="text-[13px]">
                Pictures: {plot.pictures.length}. They follow on the next
                page(s).
              </p>
            ) : (
              <p className="text-[13px]">Pictures: none attached</p>
            )}

            <h2 className="font-bold text-[14px]">Original coordinates</h2>
            <div className="overflow-x-auto rounded-xl border border-[#E2DDD4] bg-white">
              <table className="w-full text-[12px] min-w-[36rem]">
                <thead style={{ background: `${ink}12` }}>
                  <tr>
                    <th className="p-2 text-left">Point</th>
                    <th className="p-2 text-left">
                      {geographic ? "Longitude" : "Easting"}
                    </th>
                    <th className="p-2 text-left">
                      {geographic ? "Latitude" : "Northing"}
                    </th>
                    <th className="p-2 text-left">Latitude</th>
                    <th className="p-2 text-left">Longitude</th>
                  </tr>
                </thead>
                <tbody>
                  {verts.map((v, i) => (
                    <tr
                      key={plot.points[i]?.id ?? i}
                      className="border-t border-[#E2DDD4]"
                    >
                      <td className="p-2">{v.name}</td>
                      <td className="p-2">
                        {geographic
                          ? v.enteredX.toFixed(8)
                          : v.enteredX.toFixed(4)}
                      </td>
                      <td className="p-2">
                        {geographic
                          ? v.enteredY.toFixed(8)
                          : v.enteredY.toFixed(4)}
                      </td>
                      <td className="p-2">
                        {Number.isFinite(v.latitude)
                          ? v.latitude.toFixed(8)
                          : "—"}
                      </td>
                      <td className="p-2">
                        {Number.isFinite(v.longitude)
                          ? v.longitude.toFixed(8)
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h2 className="font-bold text-[14px]">Side lengths</h2>
            {sides.length === 0 ? (
              <p className="text-[12px] opacity-70">
                A side length needs at least two points.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#E2DDD4] bg-white">
                <table className="w-full text-[12px]">
                  <thead style={{ background: `${ink}12` }}>
                    <tr>
                      <th className="p-2 text-left">Side</th>
                      <th className="p-2 text-left">Length</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sides.map((s) => (
                      <tr key={s.label} className="border-t border-[#E2DDD4]">
                        <td className="p-2">{s.label}</td>
                        <td className="p-2">{s.meters.toFixed(2)} m</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/*
              2×3 map table:
              [100m rowspan 2] [500m]
              [               ] [1km ]
              [1.5km colspan 2      ]
            */}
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

            {plot.pictures && plot.pictures.length ? (
              <div className="landplot-report-pictures">
                <h2 className="font-bold text-[14px] mb-2">Pictures</h2>
                <div className="grid grid-cols-2 gap-2">
                  {plot.pictures.slice(0, 8).map((src, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={`${i}-${src.slice(0, 20)}`}
                      src={src}
                      alt={`Picture ${i + 1}`}
                      className="w-full aspect-video object-cover rounded-xl border border-[#E2DDD4]"
                    />
                  ))}
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2 print:hidden pt-2">
              <button
                type="button"
                disabled={!!status}
                onClick={() => void shareReport()}
                className="h-11 px-4 rounded-xl border text-[13px] font-semibold inline-flex items-center gap-2 disabled:opacity-40"
                style={{ borderColor: ink, color: ink }}
              >
                <Icon icon="mdi:share-variant-outline" className="w-5 h-5" />
                Share
              </button>
              <button
                type="button"
                disabled={!!status}
                onClick={() => void saveReport()}
                className="h-11 px-4 rounded-xl border text-[13px] font-semibold inline-flex items-center gap-2 disabled:opacity-40"
                style={{ borderColor: ink, color: ink }}
              >
                <Icon icon="mdi:content-save-outline" className="w-5 h-5" />
                Save
              </button>
              <button
                type="button"
                disabled={!!status}
                onClick={printReport}
                className="h-11 px-4 rounded-xl text-white text-[13px] font-semibold inline-flex items-center gap-2 disabled:opacity-40"
                style={{ background: ink }}
              >
                <Icon icon="mdi:printer-outline" className="w-5 h-5" />
                Print / Save as PDF
              </button>
            </div>

            <p className="text-[11px] opacity-70">
              Output latitude and longitude are WGS 84. Map views match the
              phone and PC report scales (100 m, 500 m, 1 km, 1.5 km).
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
