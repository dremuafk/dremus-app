"use client";

import { useMemo, useState } from "react";
import { Icon } from "@iconify/react";
import type { PlotPoint } from "@/lib/landplot-web/geometry";
import type { CoordinateSettings } from "@/lib/landplot-web/crs";
import { describeCrs, isGeographic } from "@/lib/landplot-web/crs";
import { toWgs84Vertices } from "@/lib/landplot-web/transform";
import type { PlotStyle } from "./PlotColorPicker";
import { DEFAULT_PLOT_STYLE } from "./PlotColorPicker";
import PlotMapOverlay from "./PlotMapOverlay";
import ActionButton from "./ActionButton";

const ink = "#1F4E5F";
const paper = "#F7F5F2";

const SAVE_FILE_KINDS = [
  ["kml", "Save KML"],
  ["csv", "Save CSV"],
  ["xlsx", "Save Excel"],
  ["kmz", "Save KMZ"],
] as const;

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
  plotStyle?: PlotStyle;
  onClose: () => void;
  onSave: () => void;
  onGenerateReport: () => void;
  onExport: (kind: "csv" | "kml" | "kmz" | "xlsx") => void | Promise<void>;
};

function Sketch({
  points,
  style,
  geographic,
}: {
  points: PlotPoint[];
  style: PlotStyle;
  geographic: boolean;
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
  const w = Math.max(maxX - minX, geographic ? 1e-9 : 1e-3);
  const h = Math.max(maxY - minY, geographic ? 1e-9 : 1e-3);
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
    <div>
      <p className="text-[12px] opacity-70 mb-2">
        Field schematic ({geographic ? "longitude / latitude" : "easting / northing"})
      </p>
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
    </div>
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
  plotStyle = DEFAULT_PLOT_STYLE,
  onClose,
  onSave,
  onGenerateReport,
  onExport,
}: Props) {
  const [mapOpen, setMapOpen] = useState(false);
  const title = name.trim() || "Untitled plot";
  const geographic = isGeographic(crs);
  const xLabel = geographic ? "Longitude" : "Easting";
  const yLabel = geographic ? "Latitude" : "Northing";
  const verts = useMemo(() => toWgs84Vertices(points, crs), [points, crs]);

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

          <Sketch points={points} style={plotStyle} geographic={geographic} />

          <h2 className="font-bold text-[14px]">Original coordinates</h2>
          <div className="overflow-x-auto rounded-xl border border-[#E2DDD4] bg-white">
            <table className="w-full text-[12px] min-w-[36rem]">
              <thead style={{ background: `${ink}12` }}>
                <tr>
                  <th className="p-2 text-left">Point</th>
                  <th className="p-2 text-left">{xLabel}</th>
                  <th className="p-2 text-left">{yLabel}</th>
                  <th className="p-2 text-left">Latitude</th>
                  <th className="p-2 text-left">Longitude</th>
                </tr>
              </thead>
              <tbody>
                {verts.map((v, i) => (
                  <tr key={points[i]?.id ?? i} className="border-t border-[#E2DDD4]">
                    <td className="p-2">{v.name}</td>
                    <td className="p-2">
                      {geographic ? v.enteredX.toFixed(8) : v.enteredX.toFixed(4)}
                    </td>
                    <td className="p-2">
                      {geographic ? v.enteredY.toFixed(8) : v.enteredY.toFixed(4)}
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

          <ActionButton
            disabled={!canUseResults}
            onClick={onSave}
            className="w-full h-11 rounded-xl text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2"
            style={{ background: ink }}
            title="Save on this computer"
            busyLabel="Saving…"
          >
            <Icon icon="mdi:content-save-outline" className="w-5 h-5" />
            Save on this computer
          </ActionButton>
          <ActionButton
            onClick={() => setMapOpen(true)}
            className="w-full h-11 rounded-xl border text-[13px] font-semibold inline-flex items-center justify-center gap-2"
            style={{ borderColor: ink, color: ink }}
            title="Open map"
          >
            <Icon icon="mdi:map-outline" className="w-5 h-5" />
            Open map
          </ActionButton>
          <ActionButton
            disabled={!canUseResults}
            onClick={onGenerateReport}
            className="w-full h-11 rounded-xl border text-[13px] font-semibold inline-flex items-center justify-center gap-2"
            style={{ borderColor: ink, color: ink }}
            title="Generate report"
            busyLabel="Opening…"
          >
            <Icon icon="mdi:file-document-outline" className="w-5 h-5" />
            Generate report
          </ActionButton>
          <div className="flex flex-wrap gap-2">
            {SAVE_FILE_KINDS.map(([kind, label]) => (
              <ActionButton
                key={kind}
                disabled={!canUseResults}
                onClick={() => onExport(kind)}
                className="h-10 px-3 rounded-xl border text-[12px]"
                style={{ borderColor: ink }}
                title={label}
                busyLabel="Saving…"
              >
                {label}
              </ActionButton>
            ))}
          </div>
        </div>
      </div>

      {mapOpen ? (
        <PlotMapOverlay
          title={title}
          points={points}
          crs={crs}
          fillColor={plotStyle.fill}
          strokeColor={plotStyle.stroke}
          onClose={() => setMapOpen(false)}
        />
      ) : null}
    </div>
  );
}
