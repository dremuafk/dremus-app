"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@iconify/react";
import {
  assessPolygon,
  formatArea,
  formatLength,
  type PlotPoint,
} from "@/lib/landplot-web/geometry";
import WebAdSlot from "./WebAdSlot";

type Tab = "home" | "new" | "saved" | "settings";
type CoordMode = "wgs84" | "meters";

type SavedPlot = {
  id: string;
  name: string;
  notes: string;
  mode: CoordMode;
  points: PlotPoint[];
  areaSquareMeters: number | null;
  perimeterMeters: number | null;
  createdAt: string;
};

const STORAGE_KEY = "landplot-web-plots-v1";
const ink = "#1F4E5F";
const brass = "#8C6A3D";
const paper = "#F7F5F2";

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function emptyRow(index: number): PlotPoint {
  return { id: uid(), name: `P${index + 1}`, x: 0, y: 0 };
}

function loadPlots(): SavedPlot[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedPlot[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function savePlots(plots: SavedPlot[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(plots));
}

function PlotSketch({
  points,
  mode,
}: {
  points: PlotPoint[];
  mode: CoordMode;
}) {
  const path = useMemo(() => {
    if (points.length < 2) return "";
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = Math.max(maxX - minX, 1e-9);
    const spanY = Math.max(maxY - minY, 1e-9);
    const pad = 24;
    const w = 320;
    const h = 220;
    const sx = (w - pad * 2) / spanX;
    const sy = (h - pad * 2) / spanY;
    const s = Math.min(sx, sy);
    const mapped = points.map((p) => {
      const x = pad + (p.x - minX) * s;
      // SVG y grows down; flip so north/up feels natural for meters & lat.
      const y = h - pad - (p.y - minY) * s;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return mapped.join(" ");
  }, [points]);

  return (
    <div className="rounded-xl border border-[#E2DDD4] bg-white overflow-hidden">
      <svg viewBox="0 0 320 220" className="w-full h-[220px] bg-[#eef3f5]">
        <rect width="320" height="220" fill="#eef3f5" />
        {points.length >= 3 ? (
          <polygon
            points={path}
            fill={`${ink}33`}
            stroke={ink}
            strokeWidth="2"
          />
        ) : points.length >= 2 ? (
          <polyline
            points={path}
            fill="none"
            stroke={ink}
            strokeWidth="2"
          />
        ) : null}
        {points.map((p, i) => {
          if (!path) return null;
          const parts = path.split(" ");
          const [cx, cy] = parts[i]?.split(",") ?? [];
          if (!cx || !cy) return null;
          return (
            <g key={p.id}>
              <circle cx={cx} cy={cy} r="4" fill={brass} />
              <text
                x={Number(cx) + 6}
                y={Number(cy) - 6}
                fontSize="10"
                fill={ink}
              >
                {p.name}
              </text>
            </g>
          );
        })}
        <text x="10" y="16" fontSize="10" fill="#5a6b70">
          {mode === "wgs84" ? "WGS84 preview" : "Grid preview"}
        </text>
      </svg>
    </div>
  );
}

export default function LandPlotWebApp() {
  const [tab, setTab] = useState<Tab>("home");
  const [mode, setMode] = useState<CoordMode>("wgs84");
  const [name, setName] = useState("Untitled plot");
  const [notes, setNotes] = useState("");
  const [rows, setRows] = useState<PlotPoint[]>([
    emptyRow(0),
    emptyRow(1),
    emptyRow(2),
  ]);
  const [plots, setPlots] = useState<SavedPlot[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    setPlots(loadPlots());
  }, []);

  useEffect(() => {
    // Push AdSense fill if configured.
    const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim();
    if (!client) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({});
    } catch {
      /* ignore */
    }
  }, [tab]);

  const geometry = useMemo(
    () => assessPolygon(rows, mode),
    [rows, mode],
  );

  const selected = plots.find((p) => p.id === selectedId) ?? null;

  const updateRow = (id: string, patch: Partial<PlotPoint>) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    );
  };

  const addRow = () => {
    setRows((prev) => [...prev, emptyRow(prev.length)]);
  };

  const removeRow = (id: string) => {
    setRows((prev) => (prev.length <= 3 ? prev : prev.filter((r) => r.id !== id)));
  };

  const clearDraft = () => {
    setName("Untitled plot");
    setNotes("");
    setRows([emptyRow(0), emptyRow(1), emptyRow(2)]);
    setMessage("");
  };

  const savePlot = useCallback(() => {
    const result = assessPolygon(rows, mode);
    if (result.errors.length) {
      setMessage(result.errors[0]);
      return;
    }
    const plot: SavedPlot = {
      id: uid(),
      name: name.trim() || "Untitled plot",
      notes: notes.trim(),
      mode,
      points: rows.map((r) => ({ ...r })),
      areaSquareMeters: result.areaSquareMeters,
      perimeterMeters: result.perimeterMeters,
      createdAt: new Date().toISOString(),
    };
    const next = [plot, ...plots];
    setPlots(next);
    savePlots(next);
    setSelectedId(plot.id);
    setMessage("Plot saved in this browser.");
    setTab("saved");
  }, [rows, mode, name, notes, plots]);

  const deletePlot = (id: string) => {
    const next = plots.filter((p) => p.id !== id);
    setPlots(next);
    savePlots(next);
    if (selectedId === id) setSelectedId(null);
  };

  const openPlot = (plot: SavedPlot) => {
    setSelectedId(plot.id);
    setName(plot.name);
    setNotes(plot.notes);
    setMode(plot.mode);
    setRows(plot.points.map((p) => ({ ...p, id: p.id || uid() })));
    setTab("new");
  };

  const xLabel = mode === "wgs84" ? "Longitude" : "Easting (m)";
  const yLabel = mode === "wgs84" ? "Latitude" : "Northing (m)";

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: paper, color: ink }}
    >
      <header
        className="sticky top-0 z-20 text-white px-4 py-3 flex items-center justify-between gap-3"
        style={{ background: ink }}
      >
        <div>
          <p className="text-[10px] tracking-[0.18em] uppercase opacity-80">
            Online · with ads
          </p>
          <h1 className="text-[18px] font-black uppercase leading-tight">
            LandPlot Mapper
          </h1>
        </div>
        <a
          href="../../view/?id=landplot-mapper"
          className="text-[11px] tracking-[0.12em] uppercase opacity-90 hover:opacity-100"
        >
          ← App page
        </a>
      </header>

      <div className="flex-1 w-full max-w-[1200px] mx-auto px-3 py-4 pb-24 flex gap-3 items-start">
        {/* Left vertical rail — desktop / wide only */}
        <aside className="hidden xl:flex sticky top-20 flex-col gap-3 shrink-0 w-[160px]">
          <WebAdSlot slot="vertical" />
          <WebAdSlot slot="vertical" />
        </aside>

        <main className="flex-1 min-w-0 max-w-3xl mx-auto">
        {tab === "home" && (
          <section className="space-y-4">
            <WebAdSlot slot="banner" className="w-full" />
            <div className="rounded-2xl border border-[#E2DDD4] bg-white p-5">
              <h2 className="text-[22px] font-black uppercase">Home</h2>
              <p className="mt-2 text-[14px] opacity-80 leading-relaxed max-w-[54ch]">
                Use the online mapper in your browser. Enter coordinates, review
                area and perimeter, and save plots on this device. For offline
                work and full desktop tools, download the Windows app (phrase
                activation required).
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setTab("new")}
                  className="h-11 px-5 rounded-full text-white text-[12px] tracking-[0.14em] uppercase"
                  style={{ background: ink }}
                >
                  New plot
                </button>
                <button
                  type="button"
                  onClick={() => setTab("saved")}
                  className="h-11 px-5 rounded-full border text-[12px] tracking-[0.14em] uppercase"
                  style={{ borderColor: ink, color: ink }}
                >
                  Saved ({plots.length})
                </button>
              </div>
            </div>
            <PlotSketch points={rows} mode={mode} />
            <div className="rounded-xl border border-[#E2DDD4] bg-white p-4 text-[13px]">
              <p>
                <strong>Draft area:</strong> {formatArea(geometry.areaSquareMeters)}
              </p>
              <p className="mt-1">
                <strong>Draft perimeter:</strong>{" "}
                {formatLength(geometry.perimeterMeters)}
              </p>
            </div>
            <div className="xl:hidden grid grid-cols-2 gap-2 justify-items-center">
              <WebAdSlot slot="vertical" />
              <WebAdSlot slot="vertical" />
            </div>
          </section>
        )}

        {tab === "new" && (
          <section className="space-y-4">
            <div className="rounded-2xl border border-[#E2DDD4] bg-white p-4 space-y-3">
              <h2 className="text-[20px] font-black uppercase">New plot</h2>
              <label className="block text-[12px] uppercase tracking-[0.12em]">
                Plot name
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full h-10 px-3 rounded-lg border border-[#E2DDD4] bg-white"
                />
              </label>
              <label className="block text-[12px] uppercase tracking-[0.12em]">
                Notes
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E2DDD4] bg-white"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setMode("wgs84")}
                  className="h-9 px-4 rounded-full text-[11px] tracking-[0.12em] uppercase"
                  style={{
                    background: mode === "wgs84" ? ink : "#fff",
                    color: mode === "wgs84" ? "#fff" : ink,
                    border: `1px solid ${ink}`,
                  }}
                >
                  Lat / Lon (WGS84)
                </button>
                <button
                  type="button"
                  onClick={() => setMode("meters")}
                  className="h-9 px-4 rounded-full text-[11px] tracking-[0.12em] uppercase"
                  style={{
                    background: mode === "meters" ? ink : "#fff",
                    color: mode === "meters" ? "#fff" : ink,
                    border: `1px solid ${ink}`,
                  }}
                >
                  Easting / Northing
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2DDD4] bg-white overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead style={{ background: `${ink}12` }}>
                  <tr>
                    <th className="p-2 text-left">Name</th>
                    <th className="p-2 text-left">{xLabel}</th>
                    <th className="p-2 text-left">{yLabel}</th>
                    <th className="p-2" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-t border-[#E2DDD4]">
                      <td className="p-2">
                        <input
                          value={row.name}
                          onChange={(e) =>
                            updateRow(row.id, { name: e.target.value })
                          }
                          className="w-20 h-9 px-2 rounded border border-[#E2DDD4]"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          step="any"
                          value={row.x}
                          onChange={(e) =>
                            updateRow(row.id, {
                              x: Number(e.target.value),
                            })
                          }
                          className="w-full min-w-[7rem] h-9 px-2 rounded border border-[#E2DDD4]"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          step="any"
                          value={row.y}
                          onChange={(e) =>
                            updateRow(row.id, {
                              y: Number(e.target.value),
                            })
                          }
                          className="w-full min-w-[7rem] h-9 px-2 rounded border border-[#E2DDD4]"
                        />
                      </td>
                      <td className="p-2">
                        <button
                          type="button"
                          onClick={() => removeRow(row.id)}
                          className="text-[11px] uppercase tracking-[0.1em] opacity-70"
                        >
                          Del
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={addRow}
                className="h-10 px-4 rounded-full border text-[12px] tracking-[0.12em] uppercase"
                style={{ borderColor: ink }}
              >
                Add point
              </button>
              <button
                type="button"
                onClick={clearDraft}
                className="h-10 px-4 rounded-full border text-[12px] tracking-[0.12em] uppercase"
                style={{ borderColor: brass, color: brass }}
              >
                Clear
              </button>
              <button
                type="button"
                onClick={savePlot}
                className="h-10 px-5 rounded-full text-white text-[12px] tracking-[0.12em] uppercase"
                style={{ background: ink }}
              >
                Review & save
              </button>
            </div>

            <PlotSketch points={rows} mode={mode} />

            <div className="rounded-xl border border-[#E2DDD4] bg-white p-4 text-[13px] space-y-1">
              <p>
                <strong>Area:</strong> {formatArea(geometry.areaSquareMeters)}
              </p>
              <p>
                <strong>Perimeter:</strong>{" "}
                {formatLength(geometry.perimeterMeters)}
              </p>
              {geometry.warnings.map((w) => (
                <p key={w} className="text-[#8A5A00]">
                  {w}
                </p>
              ))}
              {geometry.errors.map((e) => (
                <p key={e} className="text-[#8b2e2e]">
                  {e}
                </p>
              ))}
              {message ? (
                <p className="text-[12px]" style={{ color: brass }}>
                  {message}
                </p>
              ) : null}
            </div>
            <WebAdSlot slot="rectangle" className="mt-1" />
          </section>
        )}

        {tab === "saved" && (
          <section className="space-y-3">
            <h2 className="text-[20px] font-black uppercase">Saved plots</h2>
            <p className="text-[13px] opacity-75">
              Stored in this browser only (localStorage). Download the PC app for
              full offline library and exports.
            </p>
            <WebAdSlot slot="rectangle" />
            {plots.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E2DDD4] p-8 text-center text-[14px] opacity-70">
                No saved plots yet.
              </div>
            ) : (
              <ul className="space-y-2">
                {plots.map((plot) => (
                  <li
                    key={plot.id}
                    className="rounded-xl border border-[#E2DDD4] bg-white p-4 flex flex-wrap items-start justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold">{plot.name}</p>
                      <p className="text-[12px] opacity-70 mt-1">
                        {formatArea(plot.areaSquareMeters)} ·{" "}
                        {formatLength(plot.perimeterMeters)} ·{" "}
                        {plot.mode === "wgs84" ? "WGS84" : "Grid"}
                      </p>
                      {plot.notes ? (
                        <p className="text-[12px] mt-1 opacity-80">{plot.notes}</p>
                      ) : null}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => openPlot(plot)}
                        className="h-9 px-3 rounded-full text-white text-[11px] tracking-[0.1em] uppercase"
                        style={{ background: ink }}
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePlot(plot.id)}
                        className="h-9 px-3 rounded-full border text-[11px] tracking-[0.1em] uppercase"
                        style={{ borderColor: "#8b2e2e", color: "#8b2e2e" }}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {selected ? (
              <div className="pt-2">
                <PlotSketch points={selected.points} mode={selected.mode} />
              </div>
            ) : null}
          </section>
        )}

        {tab === "settings" && (
          <section className="space-y-4">
            <h2 className="text-[20px] font-black uppercase">Settings</h2>
            <div className="rounded-2xl border border-[#E2DDD4] bg-white p-5 space-y-3 text-[14px]">
              <p>
                <strong>Default coordinate mode:</strong>{" "}
                {mode === "wgs84" ? "Latitude / Longitude (WGS84)" : "Projected meters"}
              </p>
              <p className="opacity-80 leading-relaxed">
                This online version covers the core survey workflow with ads. The
                Windows download keeps phrase activation and runs without ads for
                full desktop features (CRS catalog, imports, reports, packages).
              </p>
              <a
                href="../../view/?id=landplot-mapper"
                className="inline-flex h-11 items-center px-5 rounded-full text-white text-[12px] tracking-[0.14em] uppercase"
                style={{ background: ink }}
              >
                Get Windows download
              </a>
            </div>
          </section>
        )}
        </main>

        {/* Right vertical rail — desktop / wide only */}
        <aside className="hidden xl:flex sticky top-20 flex-col gap-3 shrink-0 w-[160px]">
          <WebAdSlot slot="vertical" />
          <WebAdSlot slot="vertical" />
        </aside>
      </div>

      <nav
        className="fixed bottom-0 inset-x-0 z-30 border-t border-[#E2DDD4] bg-white"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="max-w-5xl mx-auto grid grid-cols-4">
          {(
            [
              ["home", "Home", "mdi:map-outline"],
              ["new", "New plot", "mdi:vector-polyline"],
              ["saved", "Saved", "mdi:folder-outline"],
              ["settings", "Settings", "mdi:cog-outline"],
            ] as const
          ).map(([id, label, icon]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className="flex flex-col items-center gap-1 py-2.5 text-[11px]"
                style={{
                  color: active ? ink : "#3D4A4F",
                  fontWeight: active ? 700 : 500,
                  background: active ? `${ink}14` : "transparent",
                }}
              >
                <Icon icon={icon} className="w-5 h-5" />
                {label}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
