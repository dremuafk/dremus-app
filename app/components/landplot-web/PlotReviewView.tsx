"use client";

import { Icon } from "@iconify/react";
import type { PlotPoint } from "@/lib/landplot-web/geometry";
import type { CoordinateSettings } from "@/lib/landplot-web/crs";
import { describeCrs, isGeographic } from "@/lib/landplot-web/crs";
import type { PlotStyle } from "./PlotColorPicker";

const ink = "#1F4E5F";
const paper = "#F7F5F2";

type Props = {
  name: string;
  referenceNumber: string;
  crs: CoordinateSettings;
  points: PlotPoint[];
  areaPrimary: string;
  areaSecondary: string;
  perimeterPrimary: string;
  perimeterSecondary: string;
  errors: string[];
  warnings: string[];
  canUseResults: boolean;
  plotStyle: PlotStyle;
  onClose: () => void;
  onSave: () => void;
  onOpenMap: () => void;
  onExport: (kind: "csv" | "kml" | "kmz" | "xlsx") => void;
};

function Sketch({
  points,
  style,
}: {
  points: PlotPoint[];
  style: PlotStyle;
}) {
  if (points.length < 2) {
    return (
      <div className="h-48 rounded-xl border border-[#E2DDD4] bg-white flex items-center justify-center text-[13px] opacity-70">
        Need at least two points for a sketch.
      </div>
    );
  }
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const w = Math.max(maxX - minX, 1e-9);
  const h = Math.max(maxY - minY, 1e-9);
  const pad = 16;
  const vb = 280;
  const scale = (vb - pad * 2) / Math.max(w, h);
  const path = points
    .map((p, i) => {
      const x = pad + (p.x - minX) * scale;
      const y = vb - (pad + (p.y - minY) * scale);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${vb} ${vb}`}
      className="w-full h-auto rounded-xl border border-[#E2DDD4] bg-white"
    >
      <path
        d={`${path} Z`}
        fill={style.fill}
        stroke={style.stroke}
        strokeWidth={2.5}
      />
      {points.map((p, i) => {
        const x = pad + (p.x - minX) * scale;
        const y = vb - (pad + (p.y - minY) * scale);
        return (
          <g key={p.id}>
            <circle cx={x} cy={y} r={4} fill={style.stroke} />
            <text
              x={x + 6}
              y={y - 6}
              fontSize={10}
              fill={ink}
              fontWeight={700}
            >
              {p.name || `P${i + 1}`}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Full-screen review like PC/Android PlotPreviewScreen. */
export default function PlotReviewView({
  name,
  referenceNumber,
  crs,
  points,
  areaPrimary,
  areaSecondary,
  perimeterPrimary,
  perimeterSecondary,
  errors,
  warnings,
  canUseResults,
  plotStyle,
  onClose,
  onSave,
  onOpenMap,
  onExport,
}: Props) {
  const title = name.trim() || "Untitled plot";
  const xLabel = isGeographic(crs) ? "Longitude" : "Easting";
  const yLabel = isGeographic(crs) ? "Latitude" : "Northing";

  return (
    <div
      className="fixed inset-0 z-[9000] flex flex-col"
      style={{ background: paper, color: ink }}
    >
      <header
        className="shrink-0 text-white px-3 py-3 flex items-center gap-2"
        style={{ background: ink }}
      >
        <button
          type="button"
          onClick={onClose}
          className="w-10 h-10 rounded-full flex items-center justify-center"
          aria-label="Back"
        >
          <Icon icon="mdi:arrow-left" className="w-6 h-6" />
        </button>
        <h1 className="flex-1 font-bold text-[16px] truncate">{title}</h1>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="p-4 space-y-4 max-w-3xl mx-auto pb-10">
          {referenceNumber.trim() ? (
            <p className="text-[13px]">Reference {referenceNumber.trim()}</p>
          ) : null}
          <p className="font-bold text-[14px]">{describeCrs(crs)}</p>

          {errors.length ? (
            <div className="rounded-xl border border-[#e2b4b4] bg-[#fff5f5] p-3 space-y-1">
              <p className="font-bold text-[13px]">Boundary problems</p>
              {errors.map((e) => (
                <p key={e} className="text-[12px] text-[#8b2e2e]">
                  {e}
                </p>
              ))}
            </div>
          ) : null}

          {warnings.length ? (
            <div className="rounded-xl border border-[#e8d4a8] bg-[#fff8eb] p-3 space-y-1">
              <p className="font-bold text-[13px]">Check these</p>
              {warnings.map((w) => (
                <p key={w} className="text-[12px] text-[#8A5A00]">
                  {w}
                </p>
              ))}
            </div>
          ) : null}

          {canUseResults ? (
            <>
              <div className="rounded-xl border border-[#E2DDD4] bg-white p-4">
                <p className="text-[12px] opacity-70">Area</p>
                <p className="text-[22px] font-bold mt-1">{areaPrimary}</p>
                <p className="text-[12px] opacity-70 mt-1">{areaSecondary}</p>
              </div>
              <div className="rounded-xl border border-[#E2DDD4] bg-white p-4">
                <p className="text-[12px] opacity-70">Perimeter</p>
                <p className="text-[22px] font-bold mt-1">{perimeterPrimary}</p>
                <p className="text-[12px] opacity-70 mt-1">
                  {perimeterSecondary}
                </p>
              </div>
            </>
          ) : null}

          <Sketch points={points} style={plotStyle} />

          <h2 className="font-bold text-[14px]">Original coordinates</h2>
          <div className="overflow-x-auto rounded-xl border border-[#E2DDD4] bg-white">
            <table className="w-full text-[12px]">
              <thead style={{ background: `${ink}12` }}>
                <tr>
                  <th className="p-2 text-left">Point</th>
                  <th className="p-2 text-left">{xLabel}</th>
                  <th className="p-2 text-left">{yLabel}</th>
                </tr>
              </thead>
              <tbody>
                {points.map((p) => (
                  <tr key={p.id} className="border-t border-[#E2DDD4]">
                    <td className="p-2">{p.name}</td>
                    <td className="p-2">
                      {isGeographic(crs) ? p.x.toFixed(8) : p.x.toFixed(4)}
                    </td>
                    <td className="p-2">
                      {isGeographic(crs) ? p.y.toFixed(8) : p.y.toFixed(4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button
            type="button"
            disabled={!canUseResults}
            onClick={onSave}
            className="w-full h-11 rounded-xl text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-40"
            style={{ background: ink }}
          >
            <Icon icon="mdi:content-save-outline" className="w-5 h-5" />
            Save on this computer
          </button>
          <button
            type="button"
            onClick={onOpenMap}
            className="w-full h-11 rounded-xl border text-[13px] font-semibold inline-flex items-center justify-center gap-2"
            style={{ borderColor: ink, color: ink }}
          >
            <Icon icon="mdi:map-outline" className="w-5 h-5" />
            Open map
          </button>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!canUseResults}
              onClick={() => onExport("kml")}
              className="h-10 px-3 rounded-xl border text-[12px] disabled:opacity-40"
              style={{ borderColor: ink }}
            >
              Save KML
            </button>
            <button
              type="button"
              disabled={!canUseResults}
              onClick={() => onExport("kmz")}
              className="h-10 px-3 rounded-xl border text-[12px] disabled:opacity-40"
              style={{ borderColor: ink }}
            >
              Save KMZ
            </button>
            <button
              type="button"
              disabled={!canUseResults}
              onClick={() => onExport("csv")}
              className="h-10 px-3 rounded-xl border text-[12px] disabled:opacity-40"
              style={{ borderColor: ink }}
            >
              Share CSV
            </button>
            <button
              type="button"
              disabled={!canUseResults}
              onClick={() => onExport("xlsx")}
              className="h-10 px-3 rounded-xl border text-[12px] disabled:opacity-40"
              style={{ borderColor: ink }}
            >
              Save Excel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
