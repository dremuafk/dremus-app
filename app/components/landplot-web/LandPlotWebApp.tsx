"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import {
  assessPolygon,
  type PlotPoint,
} from "@/lib/landplot-web/geometry";
import {
  axisLabels,
  COUNTRIES,
  CRS_PRESETS,
  DEFAULT_CRS,
  describeCrs,
  isGeographic,
  sameCrs,
  systemsForCountry,
  utmFromLngLat,
  type CoordinateSettings,
} from "@/lib/landplot-web/crs";
import {
  downloadText,
  parseCoordinateText,
  parseKmlCoordinates,
  pointsToCsv,
  pointsToKml,
} from "@/lib/landplot-web/io";
import ImportMenu, { type ImportMenuChoice } from "./ImportMenu";
import PlotGoogleMap, { type DrawnVertex } from "./PlotGoogleMap";
import WebAdSlot from "./WebAdSlot";

type Tab = "home" | "new" | "saved" | "settings";
type CoordMode = "wgs84" | "meters";

type SavedPlot = {
  id: string;
  name: string;
  notes: string;
  mode: CoordMode;
  crsId: string;
  points: PlotPoint[];
  areaSquareMeters: number | null;
  perimeterMeters: number | null;
  createdAt: string;
};

const STORAGE_KEY = "landplot-web-plots-v1";
const CRS_KEY = "landplot-web-crs-v1";
const DISPLAY_KEY = "landplot-web-display-v1";
const ink = "#1F4E5F";
const brass = "#8C6A3D";
const paper = "#F7F5F2";

type DisplayPrefs = {
  countryCode: string;
  mapType: "hybrid" | "satellite" | "normal" | "terrain";
  languageCode: "en" | "am";
  areaUnit: "m2" | "ha" | "km2" | "acres" | "ft2";
  lengthUnit: "m" | "km" | "ft";
  coordinateFormat: "decimal" | "dms";
};

const DEFAULT_DISPLAY: DisplayPrefs = {
  countryCode: "ET",
  mapType: "hybrid",
  languageCode: "en",
  areaUnit: "m2",
  lengthUnit: "m",
  coordinateFormat: "decimal",
};

function loadDisplay(): DisplayPrefs {
  try {
    const raw = localStorage.getItem(DISPLAY_KEY);
    if (!raw) return DEFAULT_DISPLAY;
    return { ...DEFAULT_DISPLAY, ...(JSON.parse(raw) as DisplayPrefs) };
  } catch {
    return DEFAULT_DISPLAY;
  }
}

function persistDisplay(display: DisplayPrefs) {
  localStorage.setItem(DISPLAY_KEY, JSON.stringify(display));
}

function formatAreaPref(m2: number | null, unit: DisplayPrefs["areaUnit"]): string {
  if (m2 == null || !Number.isFinite(m2)) return "—";
  switch (unit) {
    case "ha":
      return `${(m2 / 10000).toFixed(4)} ha`;
    case "km2":
      return `${(m2 / 1_000_000).toFixed(6)} km²`;
    case "acres":
      return `${(m2 / 4046.8564224).toFixed(4)} acres`;
    case "ft2":
      return `${(m2 * 10.7639104167).toFixed(2)} ft²`;
    default:
      return `${m2.toFixed(2)} m²`;
  }
}

function formatLengthPref(
  m: number | null,
  unit: DisplayPrefs["lengthUnit"],
): string {
  if (m == null || !Number.isFinite(m)) return "—";
  switch (unit) {
    case "km":
      return `${(m / 1000).toFixed(4)} km`;
    case "ft":
      return `${(m * 3.280839895).toFixed(2)} ft`;
    default:
      return `${m.toFixed(2)} m`;
  }
}

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function emptyRow(index: number): PlotPoint {
  return { id: uid(), name: `P${index + 1}`, x: 0, y: 0 };
}

function modeFromCrs(crs: CoordinateSettings): CoordMode {
  return isGeographic(crs) ? "wgs84" : "meters";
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

function loadCrs(): CoordinateSettings {
  try {
    const raw = localStorage.getItem(CRS_KEY);
    if (!raw) return DEFAULT_CRS;
    const parsed = JSON.parse(raw) as CoordinateSettings | string;
    if (typeof parsed === "string") {
      return CRS_PRESETS.find((p) => p.id === parsed) ?? DEFAULT_CRS;
    }
    if (parsed && typeof parsed === "object" && parsed.id) {
      return parsed;
    }
    return DEFAULT_CRS;
  } catch {
    return DEFAULT_CRS;
  }
}

function persistCrs(crs: CoordinateSettings) {
  localStorage.setItem(CRS_KEY, JSON.stringify(crs));
}

function safeFileBase(name: string) {
  return (name.trim() || "plot").replace(/[^\w\-]+/g, "_").slice(0, 60);
}

export default function LandPlotWebApp() {
  const [tab, setTab] = useState<Tab>("home");
  const [crs, setCrs] = useState<CoordinateSettings>(DEFAULT_CRS);
  const [name, setName] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [rows, setRows] = useState<PlotPoint[]>([emptyRow(0)]);
  const [plots, setPlots] = useState<SavedPlot[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [crsPickerOpen, setCrsPickerOpen] = useState(false);
  const [drawSaveOpen, setDrawSaveOpen] = useState(false);
  const [pendingDraw, setPendingDraw] = useState<DrawnVertex[] | null>(null);
  const [drawName, setDrawName] = useState("Drawn plot");
  const [drawNotes, setDrawNotes] = useState("");
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [savedQuery, setSavedQuery] = useState("");
  const [crsSearch, setCrsSearch] = useState("");
  const [display, setDisplay] = useState<DisplayPrefs>(DEFAULT_DISPLAY);
  const [zoneDetectOpen, setZoneDetectOpen] = useState(false);
  const pendingDrawRef = useRef<DrawnVertex[] | null>(null);

  const mode = modeFromCrs(crs);
  const { xLabel, yLabel } = axisLabels(crs);
  const activeCountry =
    COUNTRIES.find((c) => c.code === display.countryCode) ?? COUNTRIES[0];
  const countrySystems = useMemo(
    () => systemsForCountry(activeCountry),
    [activeCountry],
  );
  const filteredSystems = useMemo(() => {
    const q = crsSearch.trim().toLowerCase();
    if (!q) return countrySystems;
    return countrySystems.filter(
      (preset) =>
        preset.title.toLowerCase().includes(q) ||
        preset.epsgCode.toLowerCase().includes(q) ||
        activeCountry.name.toLowerCase().includes(q),
    );
  }, [countrySystems, crsSearch, activeCountry.name]);

  useEffect(() => {
    setPlots(loadPlots());
    setCrs(loadCrs());
    setDisplay(loadDisplay());
  }, []);

  useEffect(() => {
    pendingDrawRef.current = pendingDraw;
  }, [pendingDraw]);

  useEffect(() => {
    const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim();
    if (!client) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({});
    } catch {
      /* ignore */
    }
  }, [tab]);

  const geometry = useMemo(() => assessPolygon(rows, mode), [rows, mode]);
  const selected = plots.find((p) => p.id === selectedId) ?? null;

  const applyCrs = (next: CoordinateSettings) => {
    setCrs(next);
    persistCrs(next);
    setCrsPickerOpen(false);
    setZoneDetectOpen(false);
    setMessage(`Using ${describeCrs(next)} for New plot.`);
  };

  const updateDisplay = (patch: Partial<DisplayPrefs>) => {
    setDisplay((prev) => {
      const next = { ...prev, ...patch };
      persistDisplay(next);
      return next;
    });
  };

  const updateRow = (id: string, patch: Partial<PlotPoint>) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    );
  };

  const addRow = () => {
    setRows((prev) => [...prev, emptyRow(prev.length)]);
  };

  const removeRow = (id: string) => {
    setRows((prev) => {
      const next = prev.filter((r) => r.id !== id);
      return next.length ? next : [emptyRow(0)];
    });
  };

  const clearDraft = () => {
    setName("");
    setReference("");
    setNotes("");
    setRows([emptyRow(0)]);
    setMessage("");
    setClearConfirmOpen(false);
    setReviewOpen(false);
  };

  const buildPlotFromDraft = useCallback(
    (forceName?: string): SavedPlot | null => {
      const usable = rows.filter(
        (r) => Number.isFinite(r.x) && Number.isFinite(r.y),
      );
      if (usable.length < 1) {
        setMessage("Enter at least one coordinate.");
        return null;
      }
      const result = assessPolygon(usable, mode);
      if (result.errors.length && usable.length >= 3) {
        setMessage(result.errors[0]);
        return null;
      }
      return {
        id: uid(),
        name: (forceName ?? name).trim() || "Untitled plot",
        notes: [reference.trim() && `Ref: ${reference.trim()}`, notes.trim()]
          .filter(Boolean)
          .join("\n"),
        mode,
        crsId: crs.id,
        points: usable.map((r) => ({ ...r })),
        areaSquareMeters: result.areaSquareMeters,
        perimeterMeters: result.perimeterMeters,
        createdAt: new Date().toISOString(),
      };
    },
    [rows, mode, name, notes, reference, crs.id],
  );

  /** AppBar Save — persist immediately (like PC/Android). */
  const savePlot = useCallback(() => {
    let forceName: string | undefined;
    if (!name.trim()) {
      const typed = window.prompt("Name this plot", "Untitled plot");
      if (typed == null) return;
      forceName = typed;
    }
    const plot = buildPlotFromDraft(forceName);
    if (!plot) return;
    setPlots((prev) => {
      const next = [plot, ...prev];
      savePlots(next);
      return next;
    });
    setSelectedId(plot.id);
    if (forceName) setName(plot.name);
    setMessage("Saved on this computer.");
    setReviewOpen(false);
  }, [buildPlotFromDraft, name]);

  /** Review plot — preview metrics without leaving (then user can Save). */
  const reviewPlot = () => {
    const usable = rows.filter(
      (r) => Number.isFinite(r.x) && Number.isFinite(r.y),
    );
    if (usable.length < 3) {
      setMessage("A plot needs at least 3 points to review area.");
      setReviewOpen(true);
      return;
    }
    const result = assessPolygon(usable, mode);
    if (result.errors.length) {
      setMessage(result.errors[0]);
    }
    setReviewOpen(true);
  };

  const deletePlot = (id: string) => {
    const next = plots.filter((p) => p.id !== id);
    setPlots(next);
    savePlots(next);
    if (selectedId === id) setSelectedId(null);
  };

  const openPlot = (plot: SavedPlot) => {
    setSelectedId(plot.id);
    setName(plot.name === "Untitled plot" ? "" : plot.name);
    const refMatch = plot.notes.match(/^Ref:\s*(.+?)(?:\n|$)/);
    setReference(refMatch?.[1] ?? "");
    setNotes(plot.notes.replace(/^Ref:\s*.+?(?:\n|$)/, "").trim());
    const matched = CRS_PRESETS.find((p) => p.id === plot.crsId);
    if (matched) {
      setCrs(matched);
      persistCrs(matched);
    } else if (plot.mode === "wgs84") {
      setCrs(DEFAULT_CRS);
      persistCrs(DEFAULT_CRS);
    }
    setRows(
      plot.points.length
        ? plot.points.map((p) => ({ ...p, id: p.id || uid() }))
        : [emptyRow(0)],
    );
    setTab("new");
  };

  const duplicatePlot = (plot: SavedPlot) => {
    const copy: SavedPlot = {
      ...plot,
      id: uid(),
      name: `${plot.name} copy`,
      createdAt: new Date().toISOString(),
    };
    setPlots((prev) => {
      const next = [copy, ...prev];
      savePlots(next);
      return next;
    });
  };

  const filteredPlots = useMemo(() => {
    const q = savedQuery.trim().toLowerCase();
    if (!q) return plots;
    return plots.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.notes.toLowerCase().includes(q),
    );
  }, [plots, savedQuery]);

  const applyImport = (text: string) => {
    const parsed = parseCoordinateText(text);
    if (parsed.errors.length) {
      setMessage(parsed.errors[0]);
      return;
    }
    setRows(parsed.points);
    setMessage(
      `Imported ${parsed.points.length} points${
        parsed.warnings.length ? ` · ${parsed.warnings[0]}` : ""
      }.`,
    );
  };

  const exportDraft = (kind: "csv" | "kml") => {
    const base = safeFileBase(name);
    if (kind === "csv") {
      downloadText(
        `${base}.csv`,
        pointsToCsv(rows, mode),
        "text/csv;charset=utf-8",
      );
      setMessage("CSV downloaded.");
      return;
    }
    downloadText(
      `${base}.kml`,
      pointsToKml(name, rows, mode),
      "application/vnd.google-earth.kml+xml",
    );
    setMessage("KML downloaded.");
  };

  const exportSaved = (plot: SavedPlot, kind: "csv" | "kml") => {
    const base = safeFileBase(plot.name);
    if (kind === "csv") {
      downloadText(
        `${base}.csv`,
        pointsToCsv(plot.points, plot.mode),
        "text/csv;charset=utf-8",
      );
      return;
    }
    downloadText(
      `${base}.kml`,
      pointsToKml(plot.name, plot.points, plot.mode),
      "application/vnd.google-earth.kml+xml",
    );
  };

  const onImportFile = async (file: File | null) => {
    if (!file) return;
    const text = await file.text();
    setPasteText(text);
    applyImport(text);
  };

  const handleImportChoice = async (
    choice: ImportMenuChoice,
    file: File | null,
  ) => {
    if (choice === "photo" || choice === "gallery") {
      setMessage(
        "Picture OCR import is in the Windows/Android apps. On web, use CSV, TXT, or KML.",
      );
      return;
    }
    if (choice === "package") {
      setTab("saved");
      setMessage("Use Export plots from Saved, then re-import a CSV/KML here.");
      return;
    }
    if (!file) {
      setMessage("No file selected.");
      return;
    }
    const lower = file.name.toLowerCase();
    try {
      if (choice === "kmz" || lower.endsWith(".kmz")) {
        setMessage(
          "KMZ (zipped KML) works best in the desktop app. Rename/extract to .kml, or import KML.",
        );
        // Still try reading as text in case it's plain kml mislabeled.
      }
      const text = await file.text();
      if (
        choice === "kml" ||
        choice === "kmz" ||
        lower.endsWith(".kml") ||
        lower.endsWith(".xml")
      ) {
        const parsed = parseKmlCoordinates(text);
        if (parsed.errors.length && !parsed.points.length) {
          // Fall back to table parse.
          applyImport(text);
          return;
        }
        if (parsed.errors.length) {
          setMessage(parsed.errors[0]);
          return;
        }
        setRows(parsed.points);
        setCrs(DEFAULT_CRS);
        persistCrs(DEFAULT_CRS);
        setMessage(`Imported ${parsed.points.length} points from KML.`);
        return;
      }
      if (choice === "excel" || lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
        setMessage(
          "Excel (.xlsx) import is in the desktop app. Save as CSV and import CSV here.",
        );
        return;
      }
      applyImport(text);
    } catch {
      setMessage("Could not read that file.");
    }
  };

  const resetDrawTools = () => {
    window.dispatchEvent(new Event("landplot-draw-reset"));
  };

  const onDrawComplete = (vertices: DrawnVertex[]) => {
    if (!vertices || vertices.length < 3) return;
    const copy = vertices.map((v) => ({ lat: v.lat, lng: v.lng }));
    setPendingDraw(copy);
    setDrawName(`Drawn plot ${plots.length + 1}`);
    setDrawNotes("");
    // Open dialog on next frame so it paints above the map.
    window.setTimeout(() => setDrawSaveOpen(true), 0);
  };

  const cancelDrawSave = () => {
    setDrawSaveOpen(false);
    setPendingDraw(null);
    resetDrawTools();
  };

  const confirmDrawSave = () => {
    const current = pendingDrawRef.current;
    if (!current || current.length < 3) {
      window.alert("Nothing to save. Draw at least 3 points first.");
      return;
    }
    try {
      const nextRows: PlotPoint[] = current.map((v, i) => ({
        id: uid(),
        name: `P${i + 1}`,
        x: Number(v.lng),
        y: Number(v.lat),
      }));
      const result = assessPolygon(nextRows, "wgs84");
      const plotName = (drawName.trim() || "Drawn plot").slice(0, 120);
      const plot: SavedPlot = {
        id: uid(),
        name: plotName,
        notes: drawNotes.trim(),
        mode: "wgs84",
        crsId: DEFAULT_CRS.id,
        points: nextRows,
        areaSquareMeters: result.areaSquareMeters,
        perimeterMeters: result.perimeterMeters,
        createdAt: new Date().toISOString(),
      };
      setPlots((prev) => {
        const next = [plot, ...prev];
        try {
          savePlots(next);
        } catch {
          /* storage full — still keep in memory */
        }
        return next;
      });
      setSelectedId(plot.id);
      setRows(nextRows);
      setName(plot.name);
      setNotes(plot.notes);
      setCrs(DEFAULT_CRS);
      persistCrs(DEFAULT_CRS);
      setPendingDraw(null);
      setDrawSaveOpen(false);
      resetDrawTools();
      setMessage(
        `Saved · ${formatAreaPref(plot.areaSquareMeters, display.areaUnit)} · ${formatLengthPref(plot.perimeterMeters, display.lengthUnit)}`,
      );
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : "Could not save the drawn plot.",
      );
    }
  };

  const pendingGeometry = useMemo(() => {
    if (!pendingDraw || pendingDraw.length < 3) return null;
    const pts = pendingDraw.map((v, i) => ({
      id: `d${i}`,
      name: `P${i + 1}`,
      x: v.lng,
      y: v.lat,
    }));
    return assessPolygon(pts, "wgs84");
  }, [pendingDraw]);

  return (
    <div
      className="h-[100dvh] max-h-[100dvh] flex flex-col overflow-hidden"
      style={{ background: paper, color: ink }}
    >
      {tab !== "home" ? (
        <header
          className="sticky top-0 z-20 text-white px-4 py-3 flex items-center justify-between gap-3 shrink-0"
          style={{ background: ink }}
        >
          <div>
            <p className="text-[10px] tracking-[0.18em] uppercase opacity-80">
              Online · with ads
            </p>
            <h1 className="text-[18px] font-black uppercase leading-tight">
              {tab === "new"
                ? "Enter coordinates"
                : tab === "saved"
                  ? "Saved plots"
                  : tab === "settings"
                    ? "Coordinate system"
                    : "LandPlot Mapper"}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            {tab === "new" ? (
              <button
                type="button"
                onClick={savePlot}
                className="opacity-95 hover:opacity-100"
                title="Save"
                aria-label="Save"
              >
                <Icon icon="mdi:content-save-outline" className="w-6 h-6" />
              </button>
            ) : null}
            <a
              href="../../view/?id=landplot-mapper"
              className="text-[11px] tracking-[0.12em] uppercase opacity-90 hover:opacity-100"
            >
              ← App page
            </a>
          </div>
        </header>
      ) : null}

      {tab === "home" ? (
        <div className="flex-1 min-h-0 flex gap-2 px-2 pt-2 pb-[calc(3.5rem+env(safe-area-inset-bottom))]">
          <aside className="hidden xl:flex sticky top-2 self-start flex-col gap-3 shrink-0 w-[160px]">
            <WebAdSlot slot="vertical" />
          </aside>
          <div className="flex-1 min-h-0 min-w-0 relative">
            <PlotGoogleMap
              points={rows}
              mode="wgs84"
              fill
              enableDraw
              initialStyle={
                display.mapType === "normal" ? "roadmap" : display.mapType
              }
              onDrawComplete={onDrawComplete}
            />
            {message && tab === "home" ? (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-[40] rounded-full bg-white/95 px-4 py-2 text-[12px] shadow-md border border-[#E2DDD4] max-w-[90%] text-center">
                {message}
              </div>
            ) : null}
          </div>
          <aside className="hidden xl:flex sticky top-2 self-start flex-col gap-3 shrink-0 w-[160px]">
            <WebAdSlot slot="vertical" />
          </aside>
        </div>
      ) : (
        <div className="flex-1 min-h-0 w-full max-w-[1200px] mx-auto px-3 pt-4 pb-24 flex gap-3 items-stretch overflow-hidden">
          <aside className="hidden xl:flex self-start flex-col gap-3 shrink-0 w-[160px]">
            <WebAdSlot slot="vertical" />
          </aside>

          <main className="flex-1 min-w-0 max-w-3xl mx-auto flex flex-col min-h-0 h-full">
            {tab === "new" && (
              <>
              <section className="flex-1 min-h-0 overflow-y-auto space-y-4 pb-3">
                <div>
                  <p className="text-[15px] font-bold leading-snug">
                    {describeCrs(crs)}
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab("settings")}
                    className="mt-1 text-[14px] text-left"
                    style={{ color: ink }}
                  >
                    Change coordinate system
                  </button>
                </div>

                <ImportMenu onChoice={handleImportChoice} />

                {message ? (
                  <div className="rounded-xl border border-[#e2b4b4] bg-[#fff5f5] px-3 py-2 text-[13px] text-[#8b2e2e]">
                    {message}
                  </div>
                ) : null}

                <label className="block text-[13px]">
                  Plot name
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 w-full h-11 px-3 rounded-lg border border-[#E2DDD4] bg-white"
                  />
                </label>
                <label className="block text-[13px]">
                  Reference number (optional)
                  <input
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    className="mt-1 w-full h-11 px-3 rounded-lg border border-[#E2DDD4] bg-white"
                  />
                </label>
                <label className="block text-[13px]">
                  Notes (optional)
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E2DDD4] bg-white"
                  />
                </label>

                <div className="rounded-xl border border-[#E2DDD4] bg-white overflow-x-auto">
                  <table className="w-full text-[13px]">
                    <thead style={{ background: `${ink}12` }}>
                      <tr>
                        <th className="p-2 text-left">Point</th>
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
                              className="text-[12px] opacity-70"
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="p-3 border-t border-[#E2DDD4]">
                    <button
                      type="button"
                      onClick={addRow}
                      className="h-10 px-4 rounded-xl border text-[13px] inline-flex items-center gap-1"
                      style={{ borderColor: ink, color: ink }}
                    >
                      <Icon icon="mdi:plus" className="w-4 h-4" />
                      Add row
                    </button>
                  </div>
                </div>

                {reviewOpen ? (
                  <div className="rounded-2xl border border-[#E2DDD4] bg-white p-4 space-y-3">
                    <h3 className="font-bold text-[15px]">
                      {name.trim() || "Untitled plot"}
                    </h3>
                    <p className="text-[13px] opacity-80">{describeCrs(crs)}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-xl border border-[#E2DDD4] p-3">
                        <p className="text-[11px] uppercase tracking-[0.1em] opacity-60">
                          Area
                        </p>
                        <p className="font-semibold mt-1">
                          {formatAreaPref(
                            geometry.areaSquareMeters,
                            display.areaUnit,
                          )}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E2DDD4] p-3">
                        <p className="text-[11px] uppercase tracking-[0.1em] opacity-60">
                          Perimeter
                        </p>
                        <p className="font-semibold mt-1">
                          {formatLengthPref(
                            geometry.perimeterMeters,
                            display.lengthUnit,
                          )}
                        </p>
                      </div>
                    </div>
                    {geometry.warnings.map((w) => (
                      <p key={w} className="text-[12px] text-[#8A5A00]">
                        {w}
                      </p>
                    ))}
                    {geometry.errors.map((e) => (
                      <p key={e} className="text-[12px] text-[#8b2e2e]">
                        {e}
                      </p>
                    ))}
                    <button
                      type="button"
                      onClick={savePlot}
                      className="w-full h-11 rounded-xl text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2"
                      style={{ background: ink }}
                    >
                      <Icon icon="mdi:content-save" className="w-5 h-5" />
                      Save on this computer
                    </button>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => exportDraft("kml")}
                        className="h-10 px-3 rounded-xl border text-[12px]"
                        style={{ borderColor: ink }}
                      >
                        Save KML
                      </button>
                      <button
                        type="button"
                        onClick={() => exportDraft("csv")}
                        className="h-10 px-3 rounded-xl border text-[12px]"
                        style={{ borderColor: ink }}
                      >
                        Share CSV
                      </button>
                    </div>
                  </div>
                ) : null}

                <div
                  id="import-panel"
                  className="rounded-2xl border border-[#E2DDD4] bg-white p-4 space-y-3"
                >
                  <h3 className="text-[13px] font-semibold">
                    Import CSV / TXT / paste
                  </h3>
                  <textarea
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    rows={4}
                    placeholder={
                      isGeographic(crs)
                        ? "name,longitude,latitude\nP1,38.75,9.03"
                        : "name,easting,northing\nP1,500000,1000000"
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#E2DDD4] bg-white text-[13px] font-mono"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => applyImport(pasteText)}
                      className="h-10 px-4 rounded-xl text-white text-[12px]"
                      style={{ background: ink }}
                    >
                      Apply paste
                    </button>
                    <label
                      className="h-10 px-4 rounded-xl border text-[12px] inline-flex items-center cursor-pointer"
                      style={{ borderColor: ink }}
                    >
                      Import CSV
                      <input
                        type="file"
                        accept=".csv,.txt,.tsv,text/plain,text/csv"
                        className="hidden"
                        onChange={(e) =>
                          onImportFile(e.target.files?.[0] ?? null)
                        }
                      />
                    </label>
                  </div>
                </div>
              </section>
              <div
                className="shrink-0 flex gap-2 pt-2 border-t border-[#E2DDD4]"
                style={{ background: paper }}
              >
                <button
                  type="button"
                  onClick={() => setClearConfirmOpen(true)}
                  className="h-11 flex-1 rounded-xl border text-[13px] font-semibold"
                  style={{ borderColor: ink, color: ink }}
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={reviewPlot}
                  className="h-11 flex-[2] rounded-xl text-white text-[13px] font-semibold"
                  style={{ background: ink }}
                >
                  Review plot
                </button>
              </div>
              </>
            )}

            {tab === "saved" && (
              <section className="flex-1 min-h-0 overflow-y-auto space-y-3 pb-4">
                <input
                  value={savedQuery}
                  onChange={(e) => setSavedQuery(e.target.value)}
                  placeholder="Search name or reference"
                  className="w-full h-11 px-3 rounded-xl border border-[#E2DDD4] bg-white text-[14px]"
                />
                <p className="text-[12px] opacity-70">
                  Open a plot to edit coordinates. Use copy to duplicate.
                </p>
                <div className="flex gap-2 items-start">
                  <ImportMenu
                    className="flex-1"
                    onChoice={handleImportChoice}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!plots.length) return;
                      const all = plots
                        .map((p) => pointsToCsv(p.points, p.mode))
                        .join("\n\n");
                      downloadText(
                        "landplot-export.csv",
                        all,
                        "text/csv;charset=utf-8",
                      );
                    }}
                    className="h-11 flex-1 rounded-xl border text-[13px] inline-flex items-center justify-center gap-1"
                    style={{ borderColor: ink, color: ink }}
                  >
                    <Icon icon="mdi:file-upload-outline" className="w-5 h-5" />
                    Export plots
                  </button>
                </div>

                {filteredPlots.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#E2DDD4] p-8 text-center text-[14px] opacity-70">
                    {plots.length === 0
                      ? "No plots are stored on this computer yet."
                      : "No saved plot matches that search."}
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {filteredPlots.map((plot) => (
                      <li
                        key={plot.id}
                        className="rounded-xl border border-[#E2DDD4] bg-white p-3 flex items-center gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => openPlot(plot)}
                          className="flex-1 text-left min-w-0"
                        >
                          <p className="font-semibold truncate">
                            {plot.name || "Untitled"}
                          </p>
                          <p className="text-[12px] opacity-70 mt-0.5">
                            {formatAreaPref(
                              plot.areaSquareMeters,
                              display.areaUnit,
                            )}
                            {plot.notes
                              ? ` · ${plot.notes.split("\n")[0]}`
                              : ""}
                          </p>
                        </button>
                        <button
                          type="button"
                          title="Duplicate"
                          onClick={() => duplicatePlot(plot)}
                          className="w-10 h-10 rounded-full flex items-center justify-center opacity-70 hover:opacity-100"
                        >
                          <Icon icon="mdi:content-copy" className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          title="Delete"
                          onClick={() => {
                            if (
                              window.confirm("Delete this coordinate list?")
                            ) {
                              deletePlot(plot.id);
                            }
                          }}
                          className="w-10 h-10 rounded-full flex items-center justify-center text-[#8b2e2e]"
                        >
                          <Icon icon="mdi:delete-outline" className="w-5 h-5" />
                        </button>
                        <Icon
                          icon="mdi:chevron-right"
                          className="w-5 h-5 opacity-40"
                        />
                      </li>
                    ))}
                  </ul>
                )}

                {selected ? (
                  <div className="pt-2 space-y-3">
                    <div className="rounded-xl border border-[#E2DDD4] bg-white p-4 space-y-2 text-[13px]">
                      <p className="font-bold">{selected.name}</p>
                      <p className="opacity-80">
                        {describeCrs(
                          CRS_PRESETS.find((c) => c.id === selected.crsId) ??
                            DEFAULT_CRS,
                        )}
                      </p>
                      <p>
                        Area:{" "}
                        {formatAreaPref(
                          selected.areaSquareMeters,
                          display.areaUnit,
                        )}{" "}
                        · Perimeter:{" "}
                        {formatLengthPref(
                          selected.perimeterMeters,
                          display.lengthUnit,
                        )}
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => openPlot(selected)}
                          className="h-10 px-4 rounded-xl text-white text-[12px]"
                          style={{ background: ink }}
                        >
                          Edit coordinates
                        </button>
                        <button
                          type="button"
                          onClick={() => exportSaved(selected, "kml")}
                          className="h-10 px-3 rounded-xl border text-[12px]"
                          style={{ borderColor: ink }}
                        >
                          Save KML
                        </button>
                        <button
                          type="button"
                          onClick={() => exportSaved(selected, "csv")}
                          className="h-10 px-3 rounded-xl border text-[12px]"
                          style={{ borderColor: ink }}
                        >
                          Share CSV
                        </button>
                      </div>
                    </div>
                    <PlotGoogleMap
                      points={selected.points}
                      mode={selected.mode}
                    />
                  </div>
                ) : null}
              </section>
            )}

            {tab === "settings" && (
              <section className="flex-1 min-h-0 overflow-y-auto space-y-3 pb-4">
                <details
                  open
                  className="rounded-2xl border border-[#E2DDD4] bg-white overflow-hidden"
                >
                  <summary className="px-4 py-3 font-semibold cursor-pointer list-none flex items-center justify-between">
                    <span>Coordinate system in use</span>
                    <Icon icon="mdi:chevron-down" className="w-5 h-5 opacity-60" />
                  </summary>
                  <div className="px-4 pb-4 space-y-3 border-t border-[#E2DDD4] pt-3">
                    <div className="rounded-xl border border-[#E2DDD4] bg-[#f7f5f2] px-3 py-2 text-[14px] font-bold">
                      {describeCrs(crs)}
                    </div>
                    <label className="block text-[13px]">
                      Search country or system
                      <input
                        value={crsSearch}
                        onChange={(e) => setCrsSearch(e.target.value)}
                        placeholder="Search country or system"
                        className="mt-1 w-full h-11 px-3 rounded-xl border border-[#E2DDD4] bg-white text-[14px]"
                      />
                    </label>
                    <label className="block text-[13px]">
                      Country
                      <select
                        value={display.countryCode}
                        onChange={(e) =>
                          updateDisplay({ countryCode: e.target.value })
                        }
                        className="mt-1 w-full h-11 px-3 rounded-xl border border-[#E2DDD4] bg-white text-[14px]"
                      >
                        {COUNTRIES.filter((c) => {
                          const q = crsSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            c.name.toLowerCase().includes(q) ||
                            c.code.toLowerCase().includes(q)
                          );
                        }).map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <ul className="space-y-2">
                      {filteredSystems.map((preset) => {
                        const active = sameCrs(preset, crs);
                        return (
                          <li key={preset.id}>
                            <button
                              type="button"
                              onClick={() => applyCrs(preset)}
                              className="w-full text-left rounded-xl px-3 py-3 flex items-center justify-between border"
                              style={{
                                background: active ? `${ink}14` : "#fff",
                                borderColor: active ? `${ink}33` : "#E2DDD4",
                              }}
                            >
                              <span>
                                <span className="block font-semibold text-[14px]">
                                  {preset.title}
                                </span>
                                <span className="block text-[12px] opacity-70">
                                  {preset.epsgCode}
                                  {preset.projection === "geographic"
                                    ? ". Latitude and longitude."
                                    : preset.utmZone
                                      ? ` · zone ${preset.utmZone}${preset.hemisphere}`
                                      : ""}
                                </span>
                              </span>
                              {active ? (
                                <Icon
                                  icon="mdi:check"
                                  className="w-5 h-5"
                                  style={{ color: ink }}
                                />
                              ) : null}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    <button
                      type="button"
                      onClick={() => setZoneDetectOpen(true)}
                      className="h-11 px-4 rounded-xl border text-[13px] inline-flex items-center gap-2"
                      style={{ borderColor: ink, color: ink }}
                    >
                      <Icon icon="mdi:crosshairs-gps" className="w-5 h-5" />
                      Detect UTM zone using GPS
                    </button>
                  </div>
                </details>

                <details
                  open
                  className="rounded-2xl border border-[#E2DDD4] bg-white overflow-hidden"
                >
                  <summary className="px-4 py-3 font-semibold cursor-pointer list-none flex items-center justify-between">
                    <span>Display</span>
                    <Icon icon="mdi:chevron-down" className="w-5 h-5 opacity-60" />
                  </summary>
                  <div className="px-4 pb-4 space-y-3 border-t border-[#E2DDD4] pt-3">
                    <label className="block text-[13px]">
                      Default map
                      <select
                        value={display.mapType}
                        onChange={(e) =>
                          updateDisplay({
                            mapType: e.target.value as DisplayPrefs["mapType"],
                          })
                        }
                        className="mt-1 w-full h-11 px-3 rounded-xl border border-[#E2DDD4] bg-white text-[14px]"
                      >
                        <option value="hybrid">Hybrid</option>
                        <option value="satellite">Satellite</option>
                        <option value="normal">Normal</option>
                        <option value="terrain">Terrain</option>
                      </select>
                    </label>
                    <label className="block text-[13px]">
                      Language
                      <select
                        value={display.languageCode}
                        onChange={(e) =>
                          updateDisplay({
                            languageCode: e.target
                              .value as DisplayPrefs["languageCode"],
                          })
                        }
                        className="mt-1 w-full h-11 px-3 rounded-xl border border-[#E2DDD4] bg-white text-[14px]"
                      >
                        <option value="en">English</option>
                        <option value="am">አማርኛ</option>
                      </select>
                    </label>
                    <label className="block text-[13px]">
                      Area unit
                      <select
                        value={display.areaUnit}
                        onChange={(e) =>
                          updateDisplay({
                            areaUnit: e.target
                              .value as DisplayPrefs["areaUnit"],
                          })
                        }
                        className="mt-1 w-full h-11 px-3 rounded-xl border border-[#E2DDD4] bg-white text-[14px]"
                      >
                        <option value="m2">Square meters (m²)</option>
                        <option value="ha">Hectares (ha)</option>
                        <option value="km2">Square kilometers (km²)</option>
                        <option value="acres">Acres</option>
                        <option value="ft2">Square feet (ft²)</option>
                      </select>
                    </label>
                    <label className="block text-[13px]">
                      Length unit
                      <select
                        value={display.lengthUnit}
                        onChange={(e) =>
                          updateDisplay({
                            lengthUnit: e.target
                              .value as DisplayPrefs["lengthUnit"],
                          })
                        }
                        className="mt-1 w-full h-11 px-3 rounded-xl border border-[#E2DDD4] bg-white text-[14px]"
                      >
                        <option value="m">Meters (m)</option>
                        <option value="km">Kilometers (km)</option>
                        <option value="ft">Feet (ft)</option>
                      </select>
                    </label>
                    <label className="block text-[13px]">
                      Coordinate format
                      <select
                        value={display.coordinateFormat}
                        onChange={(e) =>
                          updateDisplay({
                            coordinateFormat: e.target
                              .value as DisplayPrefs["coordinateFormat"],
                          })
                        }
                        className="mt-1 w-full h-11 px-3 rounded-xl border border-[#E2DDD4] bg-white text-[14px]"
                      >
                        <option value="decimal">Decimal degrees</option>
                        <option value="dms">Degrees, minutes, seconds</option>
                      </select>
                    </label>
                    <p className="text-[12px] opacity-70">
                      Home map layers can still be switched from the layers
                      control. Default map is remembered like the apps.
                    </p>
                  </div>
                </details>

                <details className="rounded-2xl border border-[#E2DDD4] bg-white overflow-hidden">
                  <summary className="px-4 py-3 font-semibold cursor-pointer list-none flex items-center justify-between">
                    <span>About</span>
                    <Icon icon="mdi:chevron-down" className="w-5 h-5 opacity-60" />
                  </summary>
                  <div className="px-4 pb-4 space-y-3 border-t border-[#E2DDD4] pt-3 text-[13px]">
                    <p className="opacity-80 leading-relaxed">
                      Online LandPlot Mapper with ads. Draw on Home or enter
                      coordinates on New plot. The Windows download stays
                      ad-free with phrase activation.
                    </p>
                    <p className="opacity-60 text-[12px]">
                      Version web · 1.0.0 (2026)
                    </p>
                    <a
                      href="../../view/?id=landplot-mapper"
                      className="inline-flex h-11 items-center px-5 rounded-xl text-white text-[12px] font-semibold"
                      style={{ background: ink }}
                    >
                      Get Windows download
                    </a>
                  </div>
                </details>
              </section>
            )}
          </main>

          <aside className="hidden xl:flex sticky top-20 flex-col gap-3 shrink-0 w-[160px]">
            <WebAdSlot slot="vertical" />
          </aside>
        </div>
      )}

      {clearConfirmOpen ? (
        <div className="fixed inset-0 z-[9999] bg-black/40 flex items-center justify-center p-3">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-xl p-4 space-y-3">
            <h3 className="font-bold text-[16px]">Clear this form?</h3>
            <p className="text-[13px] opacity-75">
              Saved plots on this computer stay. Only the draft fields are
              cleared.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setClearConfirmOpen(false)}
                className="h-10 px-4 text-[13px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={clearDraft}
                className="h-10 px-4 rounded-xl text-white text-[13px]"
                style={{ background: ink }}
              >
                Clear
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* CRS picker modal */}
      {crsPickerOpen ? (
        <div className="fixed inset-0 z-[9999] bg-black/40 flex items-end sm:items-center justify-center p-3">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl overflow-hidden max-h-[80vh] flex flex-col">
            <div className="px-4 py-3 border-b border-[#E2DDD4] flex items-center justify-between">
              <h3 className="font-bold text-[16px]">Coordinate system</h3>
              <button
                type="button"
                onClick={() => setCrsPickerOpen(false)}
                className="text-[13px] opacity-70"
              >
                Close
              </button>
            </div>
            <p className="px-4 pt-3 text-[13px] opacity-75">
              Current: <strong>{describeCrs(crs)}</strong>
            </p>
            <ul className="overflow-y-auto p-2">
              {CRS_PRESETS.map((preset) => {
                const active = preset.id === crs.id;
                return (
                  <li key={preset.id}>
                    <button
                      type="button"
                      onClick={() => applyCrs(preset)}
                      className="w-full text-left rounded-xl px-3 py-3 flex items-center justify-between gap-2"
                      style={{
                        background: active ? `${ink}14` : undefined,
                      }}
                    >
                      <span>
                        <span className="block font-semibold text-[14px]">
                          {preset.title}
                        </span>
                        <span className="block text-[12px] opacity-70">
                          {preset.epsgCode}
                        </span>
                      </span>
                      {active ? (
                        <Icon
                          icon="mdi:check-circle"
                          className="w-5 h-5 shrink-0"
                          style={{ color: ink }}
                        />
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      ) : null}

      {zoneDetectOpen ? (
        <div className="fixed inset-0 z-[9999] bg-black/40 flex items-center justify-center p-3">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-xl p-4 space-y-3">
            <h3 className="font-bold text-[16px]">Find the UTM zone</h3>
            <p className="text-[13px] opacity-75">
              Choose a point on the map (browser location) or use the country
              center — same idea as Detect UTM zone on PC and phone.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!navigator.geolocation) {
                    window.alert("This browser cannot read GPS.");
                    return;
                  }
                  navigator.geolocation.getCurrentPosition(
                    (pos) => {
                      applyCrs(
                        utmFromLngLat(pos.coords.longitude, pos.coords.latitude),
                      );
                      setTab("new");
                    },
                    () => {
                      window.alert(
                        "Could not read GPS. Allow location, or use country center.",
                      );
                    },
                    { enableHighAccuracy: true, timeout: 15000 },
                  );
                }}
                className="h-11 rounded-xl text-white text-[13px] font-semibold"
                style={{ background: ink }}
              >
                Use GPS
              </button>
              <button
                type="button"
                onClick={() => {
                  const midLng = (activeCountry.west + activeCountry.east) / 2;
                  const midLat = (activeCountry.south + activeCountry.north) / 2;
                  applyCrs(utmFromLngLat(midLng, midLat));
                  setTab("new");
                }}
                className="h-11 rounded-xl border text-[13px] font-semibold"
                style={{ borderColor: ink, color: ink }}
              >
                Use {activeCountry.name} center
              </button>
              <button
                type="button"
                onClick={() => setZoneDetectOpen(false)}
                className="h-10 text-[13px]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Draw save dialog — like PC/Android Save plot */}
      {drawSaveOpen ? (
        <div
          className="fixed inset-0 z-[9999] bg-black/50 flex items-end sm:items-center justify-center p-3"
          onClick={(e) => {
            if (e.target === e.currentTarget) cancelDrawSave();
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#E2DDD4]">
              <h3 className="font-bold text-[16px]">Save plot</h3>
              <p className="text-[12px] opacity-70 mt-1">
                {(pendingDraw?.length ?? 0)} points ·{" "}
                {formatAreaPref(
                  pendingGeometry?.areaSquareMeters ?? null,
                  display.areaUnit,
                )}{" "}
                ·{" "}
                {formatLengthPref(
                  pendingGeometry?.perimeterMeters ?? null,
                  display.lengthUnit,
                )}
              </p>
            </div>
            <div className="p-4 space-y-3">
              <label className="block text-[12px] uppercase tracking-[0.12em]">
                Plot name
                <input
                  autoFocus
                  value={drawName}
                  onChange={(e) => setDrawName(e.target.value)}
                  className="mt-1 w-full h-10 px-3 rounded-lg border border-[#E2DDD4]"
                />
              </label>
              <label className="block text-[12px] uppercase tracking-[0.12em]">
                Notes (optional)
                <textarea
                  value={drawNotes}
                  onChange={(e) => setDrawNotes(e.target.value)}
                  rows={2}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E2DDD4]"
                />
              </label>
              <p className="text-[12px] opacity-70">
                Saved as {describeCrs(DEFAULT_CRS)} (map coordinates).
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={cancelDrawSave}
                  className="h-11 flex-1 rounded-xl border text-[13px]"
                  style={{ borderColor: ink, color: ink }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    confirmDrawSave();
                  }}
                  className="h-11 flex-[1.3] rounded-xl text-white text-[13px] font-semibold"
                  style={{ background: ink }}
                >
                  Save on this computer
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <nav
        className="fixed bottom-0 inset-x-0 z-40 border-t border-[#E2DDD4] bg-white"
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
