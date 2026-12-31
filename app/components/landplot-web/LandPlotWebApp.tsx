"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import dynamic from "next/dynamic";
import { Icon } from "@iconify/react";
import {
  assessFromCrs,
  type PlotPoint,
} from "@/lib/landplot-web/geometry";
import {
  axisLabels,
  COUNTRIES,
  countryMapView,
  CRS_PRESETS,
  DEFAULT_CRS,
  describeCrs,
  isGeographic,
  makeGeographic,
  makeUtm,
  sameCrs,
  systemsForCountry,
  utmZoneKeepingDatum,
  zoneOf,
  type CoordinateSettings,
  type CountryRegion,
} from "@/lib/landplot-web/crs";
import { preloadLeaflet } from "@/lib/landplot-web/leaflet-loader";
import type {
  ExportFileKind,
  ExportPlot,
  ImportedRecord,
} from "@/lib/landplot-web/io";
import { readPictureText } from "@/lib/landplot-web/picture-text";
import {
  deletePlotPictures,
  hydratePlotPictures,
  persistPicturesSafe,
} from "@/lib/landplot-web/picture-store";
import { fromWgs84Points, pointsForMap } from "@/lib/landplot-web/transform";
import {
  adindanShiftAt,
  crsForDrawSave,
  defaultDrawSaveKind,
  drawCentroid,
  type DrawSaveKind,
} from "@/lib/landplot-web/draw-save";
import type { ImportMenuChoice } from "./ImportMenu";
import type { DetailPlot } from "./PlotDetailView";
import PlotGoogleMap, {
  type DrawnVertex,
  type MapPlotOverlay,
} from "./PlotGoogleMap";
import type { ReportInput } from "./PlotReportView";
import PlotColorPicker, { DEFAULT_PLOT_STYLE } from "./PlotColorPicker";
import AppToast, {
  type ToastAction,
  type ToastState,
  type ToastTone,
} from "./AppToast";
import WebAdSlot from "./WebAdSlot";
import ActionButton from "./ActionButton";
import WebNotifications from "./WebNotifications";
import PasteCoordinatesPanel from "./PasteCoordinatesPanel";
import { deviceCopy } from "@/lib/landplot-web/device-copy";
import { showWebInterstitial } from "@/lib/landplot-web/web-interstitial";

const SAVE_FILE_KINDS = [
  ["kml", "Save KML"],
  ["csv", "Save CSV"],
  ["xlsx", "Save Excel"],
  ["kmz", "Save KMZ"],
  ["package", "Save saved plots"],
] as const;

/** Heavy panels — keep them out of the home-map first paint chunk. */
const ImportMenu = dynamic(() => import("./ImportMenu"), { ssr: false });
const PlotDetailView = dynamic(() => import("./PlotDetailView"), { ssr: false });
const PlotReportView = dynamic(() => import("./PlotReportView"), { ssr: false });
const PlotReviewView = dynamic(() => import("./PlotReviewView"), { ssr: false });

async function loadIo() {
  return import("@/lib/landplot-web/io");
}

type Tab = "home" | "new" | "saved" | "settings";
type CoordMode = "wgs84" | "meters";

type SavedPlot = {
  id: string;
  name: string;
  referenceNumber?: string;
  notes: string;
  mode: CoordMode;
  crsId: string;
  /** Full CRS snapshot when available (country systems beyond presets). */
  crs?: CoordinateSettings;
  points: PlotPoint[];
  areaSquareMeters: number | null;
  perimeterMeters: number | null;
  createdAt: string;
  pictures?: string[];
  fillColor?: string;
  strokeColor?: string;
};

const STORAGE_KEY = "landplot-web-plots-v1";
const CRS_KEY = "landplot-web-crs-v1";
const DISPLAY_KEY = "landplot-web-display-v1";
const MAP_VIEW_KEY = "landplot-web-map-view-v1";
const LAST_FOCUS_KEY = "landplot-web-last-focus-v1";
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

type MapView = {
  lat: number;
  lng: number;
  zoom: number;
  countryCode?: string;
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

function persistMapView(view: MapView) {
  localStorage.setItem(MAP_VIEW_KEY, JSON.stringify(view));
}

function loadLastFocusId(): string | null {
  try {
    const id = localStorage.getItem(LAST_FOCUS_KEY);
    return id && id.trim() ? id : null;
  } catch {
    return null;
  }
}

function persistLastFocusId(id: string) {
  localStorage.setItem(LAST_FOCUS_KEY, id);
}

function newestSavedPlot(plots: SavedPlot[]): SavedPlot | null {
  let newest: SavedPlot | null = null;
  for (const plot of plots) {
    if (!plot.points.length) continue;
    if (!newest || plot.createdAt > newest.createdAt) newest = plot;
  }
  return newest;
}

/** Prefer last opened/saved plot, else newest by createdAt. */
function focusSavedPlot(
  plots: SavedPlot[],
  focusId?: string | null,
): SavedPlot | null {
  if (focusId) {
    const hit = plots.find((p) => p.id === focusId && p.points.length > 0);
    if (hit) return hit;
  }
  return newestSavedPlot(plots);
}

function plotMapView(
  plot: SavedPlot,
  crsFor: (p: SavedPlot) => CoordinateSettings,
): MapView | null {
  const geo = pointsForMap(plot.points, crsFor(plot));
  if (!geo.length) return null;
  const lat = geo.reduce((s, p) => s + p.y, 0) / geo.length;
  const lng = geo.reduce((s, p) => s + p.x, 0) / geo.length;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  // Reject absurd / failed transforms so we fall back to country instead.
  if (Math.abs(lat) < 1e-8 && Math.abs(lng) < 1e-8) return null;
  return { lat, lng, zoom: 16 };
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

/** Metadata only in localStorage — pictures go to IndexedDB (local, much larger). */
function plotsMetaForStorage(plots: SavedPlot[]): SavedPlot[] {
  return plots.map((p) => ({ ...p, pictures: [] }));
}

function savePlots(plots: SavedPlot[]) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(plotsMetaForStorage(plots)),
  );
  void Promise.all(
    plots.map((p) => persistPicturesSafe(p.id, p.pictures ?? [])),
  );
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
  const [crs, setCrs] = useState<CoordinateSettings>(() =>
    typeof window !== "undefined" ? loadCrs() : DEFAULT_CRS,
  );
  const [name, setName] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [rows, setRows] = useState<PlotPoint[]>([emptyRow(0)]);
  const [plots, setPlots] = useState<SavedPlot[]>(() =>
    typeof window !== "undefined" ? loadPlots() : [],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState>(null);
  const toastIdRef = useRef(0);
  const [crsPickerOpen, setCrsPickerOpen] = useState(false);
  const [mapPopupId, setMapPopupId] = useState<string | null>(null);
  const [mapMenuOpen, setMapMenuOpen] = useState(false);
  const [mapColorOpen, setMapColorOpen] = useState(false);
  const [exportAskOpen, setExportAskOpen] = useState(false);
  const [exportKind, setExportKind] = useState<ExportFileKind | "package" | null>(
    null,
  );
  const [exportPickId, setExportPickId] = useState<string>("");
  const [drawSaveOpen, setDrawSaveOpen] = useState(false);
  const [pendingDraw, setPendingDraw] = useState<DrawnVertex[] | null>(null);
  const [drawName, setDrawName] = useState("");
  const [drawNotes, setDrawNotes] = useState("");
  const [drawEditId, setDrawEditId] = useState<string | null>(null);
  const [drawSaveKind, setDrawSaveKind] = useState<DrawSaveKind>("wgsUtm");
  const [drawAsNew, setDrawAsNew] = useState(false);
  const [datumPromptOpen, setDatumPromptOpen] = useState(false);
  const [datumChoice, setDatumChoice] = useState<"wgs84" | "adindan">("wgs84");
  const datumResolveRef = useRef<((ok: boolean) => void) | null>(null);
  const [crsReturn, setCrsReturn] = useState<Tab | "detail" | null>(null);
  const [crsPickForPlot, setCrsPickForPlot] = useState(false);
  const [crsReturnDetail, setCrsReturnDetail] = useState<DetailPlot | null>(
    null,
  );
  const [crsReturnTab, setCrsReturnTab] = useState<Tab>("new");
  const [dragPlotId, setDragPlotId] = useState<string | null>(null);
  const [dragOverPlotId, setDragOverPlotId] = useState<string | null>(null);
  const dragFromHandleRef = useRef(false);
  const [dragRowId, setDragRowId] = useState<string | null>(null);
  const [dragOverRowId, setDragOverRowId] = useState<string | null>(null);
  const dragRowFromHandleRef = useRef(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [savedQuery, setSavedQuery] = useState("");
  const [crsSearch, setCrsSearch] = useState("");
  const [countryListOpen, setCountryListOpen] = useState(false);
  const [display, setDisplay] = useState<DisplayPrefs>(() =>
    typeof window !== "undefined" ? loadDisplay() : DEFAULT_DISPLAY,
  );
  const [zoneDetectOpen, setZoneDetectOpen] = useState(false);
  const [zonePickMapOpen, setZonePickMapOpen] = useState(false);
  const [pictureBusy, setPictureBusy] = useState<string | null>(null);
  const [draftPictures, setDraftPictures] = useState<string[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [unreadNotes, setUnreadNotes] = useState(0);
  const [pasteOpen, setPasteOpen] = useState(false);
  const copy = deviceCopy();
  const [detail, setDetail] = useState<DetailPlot | null>(null);
  const [detailFromSaved, setDetailFromSaved] = useState(false);
  const [homeMapView, setHomeMapView] = useState<MapView>(() => {
    if (typeof window === "undefined") {
      return countryMapView(COUNTRIES.find((c) => c.code === "ET") ?? COUNTRIES[0]);
    }
    const loaded = loadDisplay();
    const country =
      COUNTRIES.find((c) => c.code === loaded.countryCode) ?? COUNTRIES[0];
    return { ...countryMapView(country), countryCode: country.code };
  });
  const [mapSeed, setMapSeed] = useState(0);
  const [offline, setOffline] = useState(false);
  const [reportPlot, setReportPlot] = useState<ReportInput | null>(null);
  const [exportFolderLabel, setExportFolderLabel] = useState<string | null>(
    null,
  );
  const [exportFolderPermission, setExportFolderPermission] = useState<
    "granted" | "prompt" | "denied" | "none"
  >("none");
  const [exportFolderBusy, setExportFolderBusy] = useState(false);
  const [exportFolderSupported, setExportFolderSupported] = useState(true);
  const [lastFocusId, setLastFocusId] = useState<string | null>(() =>
    typeof window !== "undefined" ? loadLastFocusId() : null,
  );
  const pendingDrawRef = useRef<DrawnVertex[] | null>(null);
  const newPlotScrollRef = useRef<HTMLElement | null>(null);
  const lastRowXRef = useRef<HTMLInputElement | null>(null);
  const addRowButtonRef = useRef<HTMLButtonElement | null>(null);

  const showToast = useCallback(
    (
      text: string,
      tone: ToastTone = "info",
      opts?: { durationMs?: number | null; actions?: ToastAction[] },
    ) => {
      toastIdRef.current += 1;
      const actions = opts?.actions?.map((action) => ({
        ...action,
        onClick: () => {
          action.onClick();
          setToast(null);
        },
      }));
      setToast({
        id: toastIdRef.current,
        text,
        tone,
        durationMs: opts?.durationMs,
        actions,
      });
    },
    [],
  );

  const refreshExportFolderLabel = useCallback(async () => {
    try {
      const { getExportFolderStatus } = await import(
        "@/lib/landplot-web/download-folder"
      );
      const status = await getExportFolderStatus();
      setExportFolderSupported(status.supported);
      setExportFolderLabel(status.folderName);
      setExportFolderPermission(status.permission);
    } catch {
      setExportFolderLabel(null);
      setExportFolderPermission("none");
    }
  }, []);

  // Check folder permission on open without prompting. Ask again on Save/Export.
  useEffect(() => {
    void refreshExportFolderLabel();
  }, [refreshExportFolderLabel]);

  useEffect(() => {
    if (tab !== "settings") return;
    void refreshExportFolderLabel();
  }, [tab, refreshExportFolderLabel]);

  const chooseExportSaveFolder = async () => {
    if (exportFolderBusy) return;
    setExportFolderBusy(true);
    try {
      const { chooseExportFolder } = await import(
        "@/lib/landplot-web/download-folder"
      );
      const result = await chooseExportFolder();
      if (result.status === "saved") {
        setExportFolderLabel(result.folderName);
        setExportFolderPermission("granted");
        showToast(
          `Save location set to “${result.folderName}”. Write access verified.`,
          "success",
        );
        return;
      }
      if (result.status === "cancelled") {
        showToast("Folder selection cancelled.", "info");
        return;
      }
      if (result.status === "denied") {
        showToast(result.message, "error");
        return;
      }
      setExportFolderSupported(false);
      showToast(
        "This browser cannot remember a save folder. Files will use the normal download bar.",
        "warn",
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not set the save folder.",
        "error",
      );
    } finally {
      setExportFolderBusy(false);
    }
  };

  const regrantExportFolder = async () => {
    if (exportFolderBusy) return;
    setExportFolderBusy(true);
    try {
      const { regrantExportFolderAccess } = await import(
        "@/lib/landplot-web/download-folder"
      );
      const result = await regrantExportFolderAccess();
      if (result.status === "granted") {
        setExportFolderLabel(result.folderName);
        setExportFolderPermission("granted");
        showToast(
          `Access restored for “${result.folderName}”.`,
          "success",
        );
        return;
      }
      if (result.status === "denied") {
        setExportFolderPermission("denied");
        showToast(result.message, "error");
        return;
      }
      if (result.status === "missing") {
        setExportFolderLabel(null);
        setExportFolderPermission("none");
        showToast("No saved folder yet. Choose a folder first.", "info");
        return;
      }
      setExportFolderSupported(false);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not restore folder access.",
        "error",
      );
    } finally {
      setExportFolderBusy(false);
    }
  };

  const clearExportSaveFolder = async () => {
    try {
      const { clearStoredDownloadFolder } = await import(
        "@/lib/landplot-web/download-folder"
      );
      await clearStoredDownloadFolder();
      setExportFolderLabel(null);
      setExportFolderPermission("none");
      showToast("Default save folder cleared.", "info");
    } catch {
      showToast("Could not clear the save folder.", "error");
    }
  };

  const askConfirm = useCallback(
    (
      text: string,
      opts?: { confirmLabel?: string; danger?: boolean },
    ): Promise<boolean> => {
      return new Promise((resolve) => {
        toastIdRef.current += 1;
        setToast({
          id: toastIdRef.current,
          text,
          tone: opts?.danger === false ? "info" : "warn",
          durationMs: null,
          actions: [
            {
              label: "Cancel",
              kind: "ghost",
              onClick: () => {
                setToast(null);
                resolve(false);
              },
            },
            {
              label: opts?.confirmLabel || "Confirm",
              kind: opts?.danger === false ? "primary" : "danger",
              onClick: () => {
                setToast(null);
                resolve(true);
              },
            },
          ],
        });
      });
    },
    [],
  );

  const askName = useCallback(
    (text: string, defaultValue: string): Promise<string | null> => {
      return new Promise((resolve) => {
        toastIdRef.current += 1;
        setToast({
          id: toastIdRef.current,
          text,
          tone: "info",
          durationMs: null,
          input: {
            defaultValue,
            placeholder: "Plot name",
            submitLabel: "Save",
            onSubmit: (value) => {
              setToast(null);
              resolve(value);
            },
            onCancel: () => resolve(null),
          },
        });
      });
    },
    [],
  );

  const reorderSavedPlots = useCallback(
    (fromId: string, toId: string) => {
      if (!fromId || !toId || fromId === toId) return;
      setPlots((prev) => {
        const from = prev.findIndex((p) => p.id === fromId);
        const to = prev.findIndex((p) => p.id === toId);
        if (from < 0 || to < 0 || from === to) return prev;
        const next = [...prev];
        const [item] = next.splice(from, 1);
        next.splice(to, 0, item);
        try {
          savePlots(next);
        } catch {
          /* ignore */
        }
        return next;
      });
    },
    [],
  );

  const mode = modeFromCrs(crs);
  const mapRows = useMemo(() => pointsForMap(rows, crs), [rows, crs]);
  const { xLabel, yLabel } = axisLabels(crs);
  const activeCountry =
    COUNTRIES.find((c) => c.code === display.countryCode) ?? COUNTRIES[0];
  const geometry = useMemo(() => assessFromCrs(rows, crs), [rows, crs]);
  const crsForPlotMemo = useCallback(
    (plot: SavedPlot): CoordinateSettings =>
      plot.crs ??
      CRS_PRESETS.find((c) => c.id === plot.crsId) ??
      crs,
    [crs],
  );

  /** Home map draws the focused/newest saved plot (draft rows stay for New plot). */
  const homeMapPoints = useMemo(() => {
    const focus = focusSavedPlot(plots, lastFocusId);
    if (!focus) return mapRows;
    const geo = pointsForMap(focus.points, crsForPlotMemo(focus));
    return geo.length ? geo : mapRows;
  }, [plots, crsForPlotMemo, mapRows, lastFocusId]);

  const homePlotOverlays = useMemo((): MapPlotOverlay[] => {
    return plots
      .filter((p) => p.id !== drawEditId)
      .map((p) => {
        const geo = pointsForMap(p.points, crsForPlotMemo(p));
        if (geo.length < 2) return null;
        return {
          id: p.id,
          name: p.name,
          points: geo,
          fillColor: p.fillColor || DEFAULT_PLOT_STYLE.fill,
          strokeColor: p.strokeColor || DEFAULT_PLOT_STYLE.stroke,
        };
      })
      .filter(Boolean) as MapPlotOverlay[];
  }, [plots, crsForPlotMemo, drawEditId]);

  const mapPopupPlot = useMemo(
    () => (mapPopupId ? plots.find((p) => p.id === mapPopupId) ?? null : null),
    [mapPopupId, plots],
  );

  const rememberFocus = useCallback((plotId: string, plot?: SavedPlot) => {
    setLastFocusId(plotId);
    persistLastFocusId(plotId);
    if (!plot) return;
    const view = plotMapView(plot, (p) =>
      p.crs ??
      CRS_PRESETS.find((c) => c.id === p.crsId) ??
      DEFAULT_CRS,
    );
    if (!view) return;
    const next = { ...view, countryCode: display.countryCode };
    setHomeMapView(next);
    persistMapView(next);
  }, [display.countryCode]);
  const countrySuggestions = useMemo(() => {
    const q = crsSearch.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q),
    );
  }, [crsSearch]);

  const filteredSystems = useMemo(() => {
    const q = crsSearch.trim().toLowerCase();
    const systems = systemsForCountry(activeCountry);
    if (!q) return systems;
    if (countrySuggestions.length) return systems;
    return systems.filter((preset) => {
      const hay = `${preset.title} ${preset.epsgCode}`.toLowerCase();
      return hay.includes(q);
    });
  }, [crsSearch, activeCountry, countrySuggestions.length]);

  // Prefetch Leaflet (also started earlier from LandPlotWebLoader).
  useEffect(() => {
    preloadLeaflet();
  }, []);

  useEffect(() => {
    const sync = () => setOffline(navigator.onLine === false);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  // Hydrate picture blobs after first paint so the map isn't blocked.
  useLayoutEffect(() => {
    const country =
      COUNTRIES.find((c) => c.code === display.countryCode) ?? COUNTRIES[0];
    const view = {
      ...countryMapView(country),
      countryCode: country.code,
    };
    persistMapView(view);
    void hydratePlotPictures(plots).then((hydrated) => {
      setPlots(hydrated);
      try {
        savePlots(hydrated);
      } catch {
        /* ignore */
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- boot once
  }, []);

  useEffect(() => {
    pendingDrawRef.current = pendingDraw;
  }, [pendingDraw]);

  const updateDisplay = (patch: Partial<DisplayPrefs>) => {
    setDisplay((prev) => {
      const next = { ...prev, ...patch };
      persistDisplay(next);
      if (patch.countryCode && patch.countryCode !== prev.countryCode) {
        const country =
          COUNTRIES.find((c) => c.code === next.countryCode) ?? COUNTRIES[0];
        const view = {
          ...countryMapView(country),
          countryCode: country.code,
        };
        setHomeMapView(view);
        persistMapView(view);
        setMapSeed((s) => s + 1);
      }
      return next;
    });
  };

  const applyCrs = (
    next: CoordinateSettings,
    opts?: { keepCountry?: boolean },
  ) => {
    setCrs(next);
    persistCrs(next);
    setCrsPickerOpen(false);
    setZoneDetectOpen(false);
    if (!opts?.keepCountry) {
      // Keep country in sync when the user picks a system from another country list.
      for (const country of COUNTRIES) {
        if (systemsForCountry(country).some((p) => p.id === next.id)) {
          if (country.code !== display.countryCode) {
            updateDisplay({ countryCode: country.code });
          }
          break;
        }
      }
    }
    showToast(`Using ${describeCrs(next)} for New plot.`, "success");
  };

  const returnFromCrsPick = () => {
    if (crsReturn === "detail" && crsReturnDetail) {
      setDetail(crsReturnDetail);
      setCrsReturnDetail(null);
      setCrsPickForPlot(false);
      setTab(crsReturnTab);
      setCrsReturn(null);
      return;
    }
    if (crsReturn && crsReturn !== "detail") {
      setTab(crsReturn);
    }
    setCrsReturn(null);
    setCrsPickForPlot(false);
  };

  const applyPlotCrs = (next: CoordinateSettings) => {
    const current = crsReturnDetail;
    if (!current) {
      applyCrs(next);
      returnFromCrsPick();
      return;
    }
    const assessed = assessFromCrs(current.points, next);
    setDetail({
      ...current,
      crs: next,
      mode: isGeographic(next) ? "wgs84" : "meters",
      areaLabel: formatAreaPref(assessed.areaSquareMeters, display.areaUnit),
      perimeterLabel: formatLengthPref(
        assessed.perimeterMeters,
        display.lengthUnit,
      ),
    });
    setCrsReturnDetail(null);
    setCrsPickForPlot(false);
    setCrsReturn(null);
    setTab(crsReturnTab);
    showToast("Tap Save to keep this coordinate system.", "info");
  };

  const pickCrs = (
    next: CoordinateSettings,
    opts?: { keepCountry?: boolean },
  ) => {
    if (crsPickForPlot) {
      applyPlotCrs(next);
      return;
    }
    applyCrs(next, opts);
    returnFromCrsPick();
  };

  const openCrsFrom = (from: Tab) => {
    setCrsPickForPlot(false);
    setCrsReturnDetail(null);
    setCrsReturn(from);
    setCrsReturnTab(from);
    setTab("settings");
  };

  const openPlotCrs = (plot: DetailPlot) => {
    setCrsReturnDetail(plot);
    setCrsPickForPlot(true);
    setCrsReturn("detail");
    setCrsReturnTab(tab);
    setDetail(null);
    setTab("settings");
  };

  const adindanCountry =
    display.countryCode === "ET" ||
    display.countryCode === "ER" ||
    display.countryCode === "SD" ||
    display.countryCode === "SS";

  const askDrawDatum = () =>
    new Promise<boolean>((resolve) => {
      datumResolveRef.current = resolve;
      setDatumChoice(
        adindanCountry && crs.datumFamily === "adindan" ? "adindan" : "wgs84",
      );
      setDatumPromptOpen(true);
    });

  const finishDatumPrompt = (accepted: boolean) => {
    setDatumPromptOpen(false);
    const resolve = datumResolveRef.current;
    datumResolveRef.current = null;
    if (!accepted) {
      resolve?.(false);
      return;
    }
    const zone = crs.utmZone && crs.utmZone >= 1 ? crs.utmZone : 37;
    const hemi = crs.hemisphere ?? "N";
    if (datumChoice === "adindan" && adindanCountry) {
      const shift =
        display.countryCode === "ET" &&
        (crs.transformationId === "epsg-1103" ||
          crs.transformationId === "epsg-1100")
          ? crs.transformationId
          : display.countryCode === "ET"
            ? "epsg-1103"
            : "epsg-1100";
      const next =
        crs.projection === "geographic"
          ? makeGeographic("adindan", shift, crs.linearUnit ?? "meters")
          : makeUtm("adindan", zone, "N", shift, crs.linearUnit ?? "meters");
      setCrs(next);
      persistCrs(next);
    } else {
      const next =
        crs.projection === "geographic"
          ? makeGeographic("wgs84", null, crs.linearUnit ?? "meters")
          : makeUtm("wgs84", zone, hemi, null, crs.linearUnit ?? "meters");
      setCrs(next);
      persistCrs(next);
    }
    resolve?.(true);
  };

  const updateRow = (id: string, patch: Partial<PlotPoint>) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    );
  };

  /** Drag-reorder coordinate rows and renumber default P1, P2… labels. */
  const reorderRows = useCallback((fromId: string, toId: string) => {
    if (!fromId || !toId || fromId === toId) return;
    setRows((prev) => {
      const from = prev.findIndex((r) => r.id === fromId);
      const to = prev.findIndex((r) => r.id === toId);
      if (from < 0 || to < 0 || from === to) return prev;
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next.map((r, i) => {
        const trimmed = r.name.trim();
        const keepCustom =
          trimmed.length > 0 && !/^P\d+$/i.test(trimmed);
        return keepCustom ? r : { ...r, name: `P${i + 1}` };
      });
    });
  }, []);

  const addRow = () => {
    setRows((prev) => [...prev, emptyRow(prev.length)]);
    // Wait for the new row to paint, then scroll so Add row stays visible too.
    window.setTimeout(() => {
      const scroller = newPlotScrollRef.current;
      const button = addRowButtonRef.current;
      const row = lastRowXRef.current;
      if (scroller && button) {
        const scrollerRect = scroller.getBoundingClientRect();
        const buttonRect = button.getBoundingClientRect();
        const overflow = buttonRect.bottom - (scrollerRect.bottom - 12);
        if (overflow > 0) {
          scroller.scrollBy({ top: overflow, behavior: "smooth" });
        } else {
          button.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      } else {
        button?.scrollIntoView({ behavior: "smooth", block: "end" });
      }
      row?.focus({ preventScroll: true });
      row?.select?.();
    }, 60);
  };

  const crsForPlot = (plot: SavedPlot): CoordinateSettings =>
    plot.crs ??
    CRS_PRESETS.find((c) => c.id === plot.crsId) ??
    DEFAULT_CRS;

  const toDetailPlot = (plot: SavedPlot): DetailPlot => {
    const plotCrs = crsForPlot(plot);
    // Always recompute with the CRS stored on this plot (phone/PC parity).
    const assessed = assessFromCrs(plot.points, plotCrs);
    const area = assessed.areaSquareMeters ?? plot.areaSquareMeters;
    const peri = assessed.perimeterMeters ?? plot.perimeterMeters;
    return {
      id: plot.id,
      name: plot.name,
      referenceNumber: plot.referenceNumber ?? "",
      notes: plot.notes,
      mode: isGeographic(plotCrs) ? "wgs84" : "meters",
      crs: plotCrs,
      points: plot.points,
      areaLabel: formatAreaPref(area, display.areaUnit),
      perimeterLabel: formatLengthPref(peri, display.lengthUnit),
      pictures: plot.pictures ?? [],
      createdAt: plot.createdAt,
      fillColor: plot.fillColor,
      strokeColor: plot.strokeColor,
    };
  };

  const openDetailFromSaved = (plot: SavedPlot) => {
    setSelectedId(plot.id);
    setDetailFromSaved(true);
    setDetail(toDetailPlot(plot));
    rememberFocus(plot.id, plot);
  };

  const openDetailFromReview = () => {
    const usable = rows.filter(
      (r) => Number.isFinite(r.x) && Number.isFinite(r.y),
    );
    if (usable.length < 3) {
      showToast("A plot needs at least 3 points to open on the map.", "warn");
      return;
    }
    const result = assessFromCrs(usable, crs);
    if (result.errors.length) {
      showToast(result.errors[0], "error");
      return;
    }
    setDetailFromSaved(false);
    setDetail({
      id: selectedId ?? uid(),
      name: name.trim() || "Untitled plot",
      referenceNumber: reference.trim(),
      notes: notes.trim(),
      mode,
      crs,
      points: usable.map((r) => ({ ...r })),
      areaLabel: formatAreaPref(result.areaSquareMeters, display.areaUnit),
      perimeterLabel: formatLengthPref(
        result.perimeterMeters,
        display.lengthUnit,
      ),
      pictures: draftPictures,
    });
  };

  const persistDetailPlot = (d: DetailPlot) => {
    const result = assessFromCrs(d.points, d.crs);
    const saved: SavedPlot = {
      id: d.id,
      name: d.name.trim() || "Untitled plot",
      referenceNumber: d.referenceNumber.trim(),
      notes: d.notes.trim(),
      mode: isGeographic(d.crs) ? "wgs84" : "meters",
      crsId: d.crs.id,
      crs: d.crs,
      points: d.points,
      areaSquareMeters: result.areaSquareMeters,
      perimeterMeters: result.perimeterMeters,
      createdAt: d.createdAt ?? new Date().toISOString(),
      pictures: [...(d.pictures ?? [])].slice(0, 12),
      fillColor: d.fillColor,
      strokeColor: d.strokeColor,
    };
    setPlots((prev) => {
      const without = prev.filter((p) => p.id !== saved.id);
      const next = [saved, ...without];
      try {
        savePlots(next);
      } catch {
        showToast(
          "Could not save plot metadata. Try removing unused plots.",
          "warn",
        );
      }
      return next;
    });
    setSelectedId(saved.id);
    setName(saved.name === "Untitled plot" ? "" : saved.name);
    setReference(saved.referenceNumber ?? "");
    setNotes(saved.notes);
    setDraftPictures(saved.pictures ?? []);
    setDetail({
      ...d,
      name: saved.name,
      areaLabel: formatAreaPref(saved.areaSquareMeters, display.areaUnit),
      perimeterLabel: formatLengthPref(
        saved.perimeterMeters,
        display.lengthUnit,
      ),
    });
    setDetailFromSaved(true);
    showToast(copy.savedOnThisDevice, "success");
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
    setDraftPictures([]);
    setReviewOpen(false);
    showToast("Draft cleared.", "info");
  };

  const buildPlotFromDraft = useCallback(
    (forceName?: string): SavedPlot | null => {
      const usable = rows.filter(
        (r) => Number.isFinite(r.x) && Number.isFinite(r.y),
      );
      if (usable.length < 1) {
        showToast("Enter at least one coordinate.", "warn");
        return null;
      }
      const result = assessFromCrs(usable, crs);
      if (result.errors.length && usable.length >= 3) {
        showToast(result.errors[0], "error");
        return null;
      }
      return {
        id: selectedId ?? uid(),
        name: (forceName ?? name).trim() || "Untitled plot",
        referenceNumber: reference.trim(),
        notes: notes.trim(),
        mode,
        crsId: crs.id,
        crs,
        points: usable.map((r) => ({ ...r })),
        areaSquareMeters: result.areaSquareMeters,
        perimeterMeters: result.perimeterMeters,
        createdAt: new Date().toISOString(),
        pictures: draftPictures,
      };
    },
    [rows, mode, name, notes, reference, crs, selectedId, draftPictures],
  );

  /** AppBar Save — persist immediately (like PC/Android). */
  const savePlot = useCallback(async () => {
    let forceName: string | undefined;
    if (!name.trim()) {
      const typed = await askName("Name this plot", "Untitled plot");
      if (typed == null) return;
      forceName = typed;
    }
    const plot = buildPlotFromDraft(forceName);
    if (!plot) return;
    setPlots((prev) => {
      const next = [plot, ...prev.filter((p) => p.id !== plot.id)];
      savePlots(next);
      return next;
    });
    setSelectedId(plot.id);
    rememberFocus(plot.id, plot);
    if (forceName) setName(plot.name);
    showToast(copy.savedOnThisDevice, "success");
    setReviewOpen(false);
  }, [askName, buildPlotFromDraft, copy.savedOnThisDevice, name, rememberFocus, showToast]);

  /** Review plot — full-screen page like phone/PC PlotPreviewScreen. */
  const reviewPlot = () => {
    const usable = rows.filter(
      (r) => Number.isFinite(r.x) && Number.isFinite(r.y) && !(r.x === 0 && r.y === 0),
    );
    if (usable.length < 3) {
      showToast("A plot needs at least 3 points to review area.", "warn");
      return;
    }
    setReviewOpen(true);
  };

  const deletePlot = (id: string) => {
    const next = plots.filter((p) => p.id !== id);
    setPlots(next);
    savePlots(next);
    void deletePlotPictures(id);
    if (selectedId === id) setSelectedId(null);
    if (lastFocusId === id) {
      const fallback = newestSavedPlot(next);
      if (fallback) rememberFocus(fallback.id, fallback);
      else {
        setLastFocusId(null);
        try {
          localStorage.removeItem(LAST_FOCUS_KEY);
        } catch {
          /* ignore */
        }
      }
    }
  };

  const openPlotForEdit = (plot: SavedPlot | DetailPlot) => {
    const asSaved: SavedPlot =
      "crsId" in plot
        ? plot
        : {
            id: plot.id,
            name: plot.name,
            referenceNumber: plot.referenceNumber,
            notes: plot.notes,
            mode: plot.mode,
            crsId: plot.crs.id,
            crs: plot.crs,
            points: plot.points,
            areaSquareMeters: null,
            perimeterMeters: null,
            createdAt: plot.createdAt ?? new Date().toISOString(),
            pictures: plot.pictures,
          };
    setSelectedId(asSaved.id);
    setName(asSaved.name === "Untitled plot" ? "" : asSaved.name);
    setReference(
      asSaved.referenceNumber ??
        asSaved.notes.match(/^Ref:\s*(.+?)(?:\n|$)/)?.[1] ??
        "",
    );
    setNotes(
      asSaved.referenceNumber != null
        ? asSaved.notes
        : asSaved.notes.replace(/^Ref:\s*.+?(?:\n|$)/, "").trim(),
    );
    const matched = crsForPlot(asSaved);
    setCrs(matched);
    persistCrs(matched);
    setRows(
      asSaved.points.length
        ? asSaved.points.map((p) => ({ ...p, id: p.id || uid() }))
        : [emptyRow(0)],
    );
    setDraftPictures(asSaved.pictures ?? []);
    setDetail(null);
    setReviewOpen(false);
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
    showToast("Copied to Saved plots.", "success");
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

  const toExportPlot = (
    plotLike: {
      name: string;
      referenceNumber?: string;
      notes?: string;
      points: PlotPoint[];
      areaSquareMeters?: number | null;
      perimeterMeters?: number | null;
      crs?: CoordinateSettings;
      crsId?: string;
      mode?: CoordMode;
    },
    overrideCrs?: CoordinateSettings,
  ): ExportPlot => {
    const resolved =
      overrideCrs ??
      plotLike.crs ??
      (plotLike.crsId
        ? CRS_PRESETS.find((c) => c.id === plotLike.crsId)
        : undefined) ??
      crs;
    return {
      name: plotLike.name.trim() || "Untitled plot",
      referenceNumber: plotLike.referenceNumber ?? "",
      notes: plotLike.notes ?? "",
      crs: resolved,
      points: plotLike.points,
      areaSquareMeters: plotLike.areaSquareMeters ?? null,
      perimeterMeters: plotLike.perimeterMeters ?? null,
    };
  };

  const applyImportedRecord = (rec: ImportedRecord) => {
    const nextCrs = rec.crs ?? crs;
    setRows(rec.points);
    if (rec.name) setName(rec.name);
    if (rec.referenceNumber) setReference(rec.referenceNumber);
    if (rec.notes) setNotes(rec.notes);
    if (rec.crs) {
      setCrs(rec.crs);
      persistCrs(rec.crs);
    }
    setReviewOpen(false);
    // Open map detail immediately so UTM imports are visible (projected to WGS 84).
    const usable = rec.points.filter(
      (r) => Number.isFinite(r.x) && Number.isFinite(r.y),
    );
    if (usable.length >= 2 && pointsForMap(usable, nextCrs).length >= 2) {
      const assessed = assessFromCrs(usable, nextCrs);
      setDetailFromSaved(false);
      setDetail({
        id: uid(),
        name: (rec.name || "Imported plot").trim(),
        referenceNumber: rec.referenceNumber ?? "",
        notes: rec.notes ?? "",
        mode: isGeographic(nextCrs) ? "wgs84" : "meters",
        crs: nextCrs,
        points: usable.map((r) => ({ ...r })),
        areaLabel: formatAreaPref(assessed.areaSquareMeters, display.areaUnit),
        perimeterLabel: formatLengthPref(
          assessed.perimeterMeters,
          display.lengthUnit,
        ),
        pictures: [],
      });
    } else {
      setTab("new");
    }
  };

  const applyImport = async (text: string) => {
    const { parseCoordinateText } = await loadIo();
    const parsed = parseCoordinateText(text);
    if (parsed.records.length) {
      if (parsed.records.length === 1) {
        applyImportedRecord(parsed.records[0]);
        return;
      }
      const savedPlots: SavedPlot[] = parsed.records.map((rec) => {
        const plotCrs = rec.crs ?? crs;
        const assessed = assessFromCrs(rec.points, plotCrs);
        return {
          id: uid(),
          name: rec.name.trim() || "Imported plot",
          referenceNumber: rec.referenceNumber,
          notes: rec.notes,
          mode: isGeographic(plotCrs) ? "wgs84" : "meters",
          crsId: plotCrs.id,
          crs: plotCrs,
          points: rec.points,
          areaSquareMeters: assessed.areaSquareMeters,
          perimeterMeters: assessed.perimeterMeters,
          createdAt: new Date().toISOString(),
        };
      });
      setPlots((prev) => {
        const next = [...savedPlots, ...prev];
        savePlots(next);
        return next;
      });
      setTab("saved");
      setSelectedId(savedPlots[0].id);
      setDetailFromSaved(true);
      setDetail(toDetailPlot(savedPlots[0]));
      showToast(
        `${savedPlots.length} plots were imported. Showing the first on the map.`,
        "success",
      );
      return;
    }
    if (parsed.errors.length) {
      showToast(parsed.errors[0], "error");
      return;
    }
    setRows(parsed.points);
    setReviewOpen(false);
    setTab("new");
  };

  const toastAfterExport = (
    status: "saved" | "cancelled" | "downloaded" | "denied" | undefined,
    okMessage: string,
  ) => {
    if (status === "cancelled") {
      showToast("Save cancelled.", "info");
      return;
    }
    if (status === "denied") {
      void refreshExportFolderLabel();
      showToast(
        "Folder access was not granted. Open Settings → Save location and click Allow access.",
        "error",
      );
      return;
    }
    if (status === "saved") {
      void refreshExportFolderLabel();
      showToast(okMessage, "success");
      return;
    }
    showToast(okMessage, "success");
  };

  const exportDraft = async (kind: ExportFileKind) => {
    await showWebInterstitial({ force: true });
    const {
      downloadBytes,
      downloadText,
      plotToCsv,
      plotToKml,
      plotToKmz,
      plotToXlsx,
    } = await loadIo();
    const base = safeFileBase(name);
    const payload = toExportPlot({
      name: name.trim() || "Untitled plot",
      referenceNumber: reference,
      notes,
      points: rows,
      areaSquareMeters: geometry.areaSquareMeters,
      perimeterMeters: geometry.perimeterMeters,
      crs,
    });
    try {
      if (kind === "csv") {
        const status = await downloadText(
          `${base}.csv`,
          plotToCsv(payload),
          "text/csv;charset=utf-8",
        );
        toastAfterExport(status, "CSV saved.");
        return;
      }
      if (kind === "kmz") {
        const status = await downloadBytes(
          `${base}.kmz`,
          plotToKmz(payload),
          "application/vnd.google-earth.kmz",
        );
        toastAfterExport(status, "KMZ saved.");
        return;
      }
      if (kind === "xlsx") {
        const status = await downloadBytes(
          `${base}.xlsx`,
          plotToXlsx(payload),
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        );
        toastAfterExport(status, "Excel saved.");
        return;
      }
      const status = await downloadText(
        `${base}.kml`,
        plotToKml(payload),
        "application/vnd.google-earth.kml+xml",
      );
      toastAfterExport(status, "KML saved.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Export failed.", "error");
    }
  };

  const exportSaved = async (
    plot: SavedPlot,
    kind: ExportFileKind | "package",
  ) => {
    await showWebInterstitial({ force: true });
    const {
      downloadBytes,
      downloadText,
      plotToCsv,
      plotToKml,
      plotToKmz,
      plotToXlsx,
      plotsPackageZip,
    } = await loadIo();
    const base = safeFileBase(plot.name);
    const payload = toExportPlot(plot, crsForPlot(plot));
    try {
      if (kind === "package") {
        return await downloadBytes(
          `${base}.zip`,
          plotsPackageZip([payload]),
          "application/zip",
        );
      }
      if (kind === "csv") {
        return await downloadText(
          `${base}.csv`,
          plotToCsv(payload),
          "text/csv;charset=utf-8",
        );
      }
      if (kind === "kmz") {
        return await downloadBytes(
          `${base}.kmz`,
          plotToKmz(payload),
          "application/vnd.google-earth.kmz",
        );
      }
      if (kind === "xlsx") {
        return await downloadBytes(
          `${base}.xlsx`,
          plotToXlsx(payload),
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        );
      }
      return await downloadText(
        `${base}.kml`,
        plotToKml(payload),
        "application/vnd.google-earth.kml+xml",
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Export failed.", "error");
      return undefined;
    }
  };

  const beginExport = (kind: ExportFileKind | "package") => {
    if (!plots.length) {
      showToast("No saved plots to export.", "warn");
      return;
    }
    setExportKind(kind);
    setExportPickId(selectedId || plots[0]?.id || "");
    setExportAskOpen(true);
  };

  const runExportChoice = async (scope: "one" | "all") => {
    if (!exportKind) return;
    const kind = exportKind;
    try {
      if (scope === "one") {
        const plot = plots.find((p) => p.id === exportPickId) ?? plots[0];
        if (!plot) return;
        const status = await exportSaved(plot, kind);
        toastAfterExport(status, `Saved “${plot.name || "plot"}”.`);
        return;
      }
      await showWebInterstitial({ force: true });
      const {
        downloadBytes,
        downloadText,
        plotsPackageZip,
        plotsToCsv,
        plotsToKml,
        plotsToKmz,
        plotsToXlsx,
      } = await loadIo();
      const payloads = plots.map((p) => toExportPlot(p, crsForPlot(p)));
      let status: "saved" | "cancelled" | "downloaded" | "denied" | undefined;
      if (kind === "package") {
        status = await downloadBytes(
          "landplot-plots.zip",
          plotsPackageZip(payloads),
          "application/zip",
        );
      } else if (kind === "csv") {
        status = await downloadText(
          "landplot-export.csv",
          plotsToCsv(payloads),
          "text/csv;charset=utf-8",
        );
      } else if (kind === "xlsx") {
        status = await downloadBytes(
          "landplot-export.xlsx",
          plotsToXlsx(payloads),
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        );
      } else if (kind === "kmz") {
        status = await downloadBytes(
          "landplot-export.kmz",
          plotsToKmz(payloads),
          "application/vnd.google-earth.kmz",
        );
      } else {
        status = await downloadText(
          "landplot-export.kml",
          plotsToKml(payloads),
          "application/vnd.google-earth.kml+xml",
        );
      }
      toastAfterExport(status, `Saved all ${plots.length} plots.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Save failed.", "error");
    } finally {
      setExportAskOpen(false);
      setExportKind(null);
    }
  };

  const importPictureWithAi = async (
    file: File,
    options?: { quiet?: boolean },
  ) => {
    const quiet = options?.quiet === true;
    setTab("new");
    setPictureBusy("Reading the picture…");
    try {
      const text = await readPictureText(file, (p) => setPictureBusy(p.status));
      const { parseCoordinateText } = await loadIo();
      const parsed = parseCoordinateText(text);
      if (parsed.errors.length && !parsed.points.length) {
        if (!quiet) {
          showToast(
            parsed.errors[0] || "No coordinates found in that picture.",
            "warn",
          );
        }
        return false;
      }
      setRows(parsed.points);
      setReviewOpen(false);
      if (!quiet) {
        showToast(
          `Read ${parsed.points.length} points from the picture. Check the table, then Review plot.`,
          "success",
        );
      }
      return true;
    } catch (err) {
      if (!quiet) {
        showToast(
          err instanceof Error ? err.message : "The picture could not be read.",
          "error",
        );
      }
      return false;
    } finally {
      setPictureBusy(null);
    }
  };

  const applyParsedImport = async (
    parsed: {
      points: PlotPoint[];
      errors: string[];
      warnings: string[];
      records: ImportedRecord[];
    },
    label: string,
  ) => {
    if (
      parsed.errors.length &&
      !parsed.points.length &&
      !parsed.records.length
    ) {
      showToast(parsed.errors[0], "error");
      return;
    }
    if (parsed.records.length > 1) {
      const { importedRecordsToMarkerText } = await loadIo();
      await applyImport(importedRecordsToMarkerText(parsed.records));
      return;
    }
    if (parsed.records.length === 1) {
      applyImportedRecord(parsed.records[0]);
      showToast(
        `Imported ${parsed.records[0].points.length} points from ${label}.`,
        "success",
      );
      return;
    }
    if (parsed.points.length) {
      setRows(parsed.points);
      setReviewOpen(false);
      setTab("new");
      showToast(`Imported ${parsed.points.length} points from ${label}.`, "success");
      return;
    }
    showToast(
      parsed.errors[0] || `No coordinates found in that ${label}.`,
      "warn",
    );
  };

  const forcedImportName = (choice: ImportMenuChoice, file: File) => {
    if (choice === "excel" && !/\.(xlsx|xls|csv)$/i.test(file.name)) {
      return `${file.name}.xlsx`;
    }
    if (choice === "kmz" && !/\.(kmz|kml)$/i.test(file.name)) {
      return `${file.name}.kmz`;
    }
    if (choice === "kml" && !/\.(kml|xml)$/i.test(file.name)) {
      return `${file.name}.kml`;
    }
    if (choice === "csv" && !/\.(csv|txt|tsv)$/i.test(file.name)) {
      return `${file.name}.csv`;
    }
    if (choice === "package" && !/\.(zip|json)$/i.test(file.name)) {
      return `${file.name}.zip`;
    }
    return file.name;
  };

  const isImageImportFile = (file: File) =>
    file.type.startsWith("image/") ||
    /\.(png|jpe?g|webp|gif|heic|heif)$/i.test(file.name);

  const handleImportChoice = async (
    choice: ImportMenuChoice,
    files: File[],
  ) => {
    if (!files.length) return;

    if (choice === "photo") {
      await importPictureWithAi(files[0]);
      return;
    }

    if (choice === "gallery") {
      if (files.length === 1) {
        await importPictureWithAi(files[0]);
        return;
      }
      showToast(`Reading ${files.length} pictures…`, "info");
      let ok = 0;
      for (const file of files) {
        if (await importPictureWithAi(file, { quiet: true })) ok += 1;
      }
      showToast(
        ok
          ? `Finished ${ok} of ${files.length} pictures. Check New plot for the last read.`
          : "No coordinates found in those pictures.",
        ok ? "success" : "warn",
      );
      return;
    }

    const imageFiles = files.filter(isImageImportFile);
    const dataFiles = files.filter((f) => !isImageImportFile(f));

    // Pictures-only batch under Import files.
    if (choice === "files" && imageFiles.length && !dataFiles.length) {
      if (imageFiles.length === 1) {
        await importPictureWithAi(imageFiles[0]);
        return;
      }
      showToast(`Reading ${imageFiles.length} pictures…`, "info");
      let ok = 0;
      for (const file of imageFiles) {
        if (await importPictureWithAi(file, { quiet: true })) ok += 1;
      }
      showToast(
        ok
          ? `Finished ${ok} of ${imageFiles.length} pictures. Check New plot for the last read.`
          : "No coordinates found in those pictures.",
        ok ? "success" : "warn",
      );
      return;
    }

    try {
      const { parseAnyPlotBytes, importedRecordsToMarkerText } = await loadIo();
      const collected: ImportedRecord[] = [];
      let failed = 0;

      const pushParsed = (
        parsed: {
          points: PlotPoint[];
          errors: string[];
          records: ImportedRecord[];
        },
        fileLabel: string,
      ) => {
        if (parsed.records.length) {
          collected.push(...parsed.records);
          return;
        }
        if (parsed.points.length) {
          collected.push({
            name: fileLabel.replace(/\.[^.]+$/, "") || "Imported plot",
            referenceNumber: "",
            notes: "",
            points: parsed.points,
            crs: null,
          });
          return;
        }
        failed += 1;
      };

      for (const file of dataFiles.length ? dataFiles : files) {
        try {
          const bytes = new Uint8Array(await file.arrayBuffer());
          const forcedName = forcedImportName(choice, file);
          const parsed = parseAnyPlotBytes(bytes, forcedName);
          pushParsed(parsed, file.name);
        } catch {
          failed += 1;
        }
      }

      if (!collected.length) {
        showToast(
          failed
            ? "Could not read coordinates from those files."
            : "No coordinates found in those files.",
          "warn",
        );
        return;
      }

      if (collected.length === 1 && (dataFiles.length || files.length) === 1) {
        await applyParsedImport(
          {
            points: collected[0].points,
            errors: [],
            warnings: [],
            records: collected,
          },
          (dataFiles[0] || files[0]).name,
        );
        if (imageFiles.length) {
          showToast(
            "Plot file imported. Pictures in that selection were skipped — use Import from gallery for photos.",
            "info",
          );
        }
        return;
      }

      await applyImport(importedRecordsToMarkerText(collected));
      if (failed > 0 || imageFiles.length > 0) {
        const bits: string[] = [];
        if (failed > 0) {
          bits.push(
            `${failed} file${failed === 1 ? "" : "s"} skipped`,
          );
        }
        if (imageFiles.length > 0) {
          bits.push(
            `${imageFiles.length} picture${imageFiles.length === 1 ? "" : "s"} skipped`,
          );
        }
        showToast(
          `Imported ${collected.length} plot${collected.length === 1 ? "" : "s"}; ${bits.join(", ")}.`,
          "warn",
        );
      }
    } catch {
      showToast("Could not read those files.", "error");
    }
  };

  const resetDrawTools = () => {
    window.dispatchEvent(new Event("landplot-draw-reset"));
  };

  const startMapEdit = (plot: SavedPlot) => {
    const geo = pointsForMap(plot.points, crsForPlot(plot));
    if (geo.length < 3) {
      showToast("This plot needs at least 3 points to edit on the map.", "warn");
      return;
    }
    setDrawEditId(plot.id);
    setMapPopupId(null);
    setMapMenuOpen(false);
    setDetail(null);
    setTab("home");
    const vertices = geo.map((p) => ({ lat: p.y, lng: p.x }));
    window.setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent("landplot-draw-edit", { detail: vertices }),
      );
    }, 40);
  };

  const onDrawComplete = (vertices: DrawnVertex[]) => {
    if (!vertices || vertices.length < 3) return;
    const copy = vertices.map((v) => ({ lat: v.lat, lng: v.lng }));
    const existing = drawEditId
      ? plots.find((p) => p.id === drawEditId) ?? null
      : null;
    const existingCrs = existing ? crsForPlot(existing) : null;
    setPendingDraw(copy);
    setDrawName(existing?.name && existing.name !== "Untitled plot" ? existing.name : "");
    setDrawNotes(existing?.notes ?? "");
    setDrawAsNew(false);
    setDrawSaveKind(defaultDrawSaveKind(copy, existingCrs));
    // Open dialog on next frame so it paints above the map.
    window.setTimeout(() => setDrawSaveOpen(true), 0);
  };

  const cancelDrawSave = () => {
    setDrawSaveOpen(false);
    setPendingDraw(null);
    setDrawEditId(null);
    setDrawAsNew(false);
    resetDrawTools();
  };

  const confirmDrawSave = () => {
    const current = pendingDrawRef.current;
    if (!current || current.length < 3) {
      showToast("Nothing to save. Draw at least 3 points first.", "warn");
      return;
    }
    const existing = drawEditId
      ? plots.find((p) => p.id === drawEditId) ?? null
      : null;
    const keepExisting = Boolean(existing) && !drawAsNew;
    const trimmed = drawName.trim();
    if (!keepExisting && !trimmed) {
      showToast("Enter a plot name to save.", "warn");
      return;
    }
    try {
      const center = drawCentroid(current);
      const shift = adindanShiftAt(center.lat, center.lng);
      const kind =
        drawSaveKind === "adindan" && !shift ? "wgsUtm" : drawSaveKind;
      const settings = crsForDrawSave(
        kind,
        current,
        shift,
        existing ? crsForPlot(existing).linearUnit ?? "meters" : crs.linearUnit ?? "meters",
      );
      const nextRows = fromWgs84Points(
        current.map((v, i) => ({
          name: existing?.points[i]?.name || `P${i + 1}`,
          lat: v.lat,
          lng: v.lng,
        })),
        settings,
      ).map((p) => ({ ...p, id: uid() }));
      if (nextRows.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) {
        showToast("The drawn corners could not be converted.", "error");
        return;
      }
      const result = assessFromCrs(nextRows, settings);
      if (result.errors.length) {
        showToast(result.errors[0], "error");
        return;
      }
      const plotName = (trimmed || existing?.name || "Drawn plot").slice(0, 120);
      const plot: SavedPlot = {
        id: keepExisting && existing ? existing.id : uid(),
        name: plotName,
        referenceNumber: keepExisting ? existing?.referenceNumber : "",
        notes: drawNotes.trim() || (keepExisting ? existing?.notes ?? "" : ""),
        mode: isGeographic(settings) ? "wgs84" : "meters",
        crsId: settings.id,
        crs: settings,
        points: nextRows,
        areaSquareMeters: result.areaSquareMeters,
        perimeterMeters: result.perimeterMeters,
        createdAt:
          keepExisting && existing
            ? existing.createdAt
            : new Date().toISOString(),
        pictures: keepExisting ? existing?.pictures : undefined,
        fillColor: keepExisting ? existing?.fillColor : undefined,
        strokeColor: keepExisting ? existing?.strokeColor : undefined,
      };
      setPlots((prev) => {
        const next = [plot, ...prev.filter((p) => p.id !== plot.id)];
        try {
          savePlots(next);
        } catch {
          /* storage full — still keep in memory */
        }
        return next;
      });
      setSelectedId(plot.id);
      rememberFocus(plot.id, plot);
      // Put the Google edits back onto the New plot inputs in the saved CRS.
      setRows(nextRows);
      setName(plot.name === "Untitled plot" ? "" : plot.name);
      setNotes(plot.notes);
      setReference(plot.referenceNumber ?? "");
      setCrs(settings);
      persistCrs(settings);
      setPendingDraw(null);
      setDrawSaveOpen(false);
      setDrawEditId(null);
      setDrawAsNew(false);
      resetDrawTools();
      showToast(
        `Saved · ${formatAreaPref(plot.areaSquareMeters, display.areaUnit)} · ${formatLengthPref(plot.perimeterMeters, display.lengthUnit)}`,
        "success",
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not save the drawn plot.",
        "error",
      );
    }
  };

  const pendingDrawCrs = useMemo(() => {
    if (!pendingDraw || pendingDraw.length < 3) return null;
    const center = drawCentroid(pendingDraw);
    const shift = adindanShiftAt(center.lat, center.lng);
    const kind = drawSaveKind === "adindan" && !shift ? "wgsUtm" : drawSaveKind;
    return crsForDrawSave(kind, pendingDraw, shift, crs.linearUnit ?? "meters");
  }, [pendingDraw, drawSaveKind, crs.linearUnit]);

  const pendingGeometry = useMemo(() => {
    if (!pendingDraw || pendingDraw.length < 3 || !pendingDrawCrs) return null;
    const pts = fromWgs84Points(
      pendingDraw.map((v, i) => ({ name: `P${i + 1}`, lat: v.lat, lng: v.lng })),
      pendingDrawCrs,
    );
    return assessFromCrs(pts, pendingDrawCrs);
  }, [pendingDraw, pendingDrawCrs]);

  const pendingDrawShift = useMemo(() => {
    if (!pendingDraw || pendingDraw.length < 3) return null;
    const center = drawCentroid(pendingDraw);
    return adindanShiftAt(center.lat, center.lng);
  }, [pendingDraw]);

  const pendingDrawZone = useMemo(() => {
    if (!pendingDraw || pendingDraw.length < 3) return 37;
    return zoneOf(drawCentroid(pendingDraw).lng);
  }, [pendingDraw]);

  return (
    <div
      className="h-[100dvh] max-h-[100dvh] flex flex-col overflow-hidden"
      style={{ background: paper, color: ink }}
    >
      {offline ? (
        <div
          role="status"
          className="shrink-0 bg-[#8A5A00] text-white text-center text-[12px] px-3 py-2"
        >
          You are offline. Saved plots still open on this device. Maps and picture reading need
          internet.
        </div>
      ) : null}
      {tab !== "home" ? (
        <header
          className="sticky top-0 z-20 text-white px-4 py-3 flex items-center justify-between gap-3 shrink-0"
          style={{ background: ink }}
        >
          <div className="flex items-center gap-2 min-w-0">
            {tab === "settings" && crsReturn ? (
              <button
                type="button"
                onClick={() => returnFromCrsPick()}
                className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                aria-label="Back"
                title="Back"
              >
                <Icon icon="mdi:arrow-left" className="w-6 h-6" />
              </button>
            ) : null}
            <div className="min-w-0">
            <p className="text-[10px] tracking-[0.18em] uppercase opacity-80">
              Online · with ads
            </p>
            <h1 className="text-[18px] font-black uppercase leading-tight">
              {tab === "new"
                ? "Enter coordinates"
                : tab === "saved"
                  ? "Saved plots"
                  : tab === "settings"
                    ? crsPickForPlot
                      ? "Plot coordinate system"
                      : "Coordinate system"
                    : "LandPlot Mapper"}
            </h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              className="relative opacity-95 hover:opacity-100"
              title="Notifications"
              aria-label="Notifications"
            >
              <Icon icon="mdi:bell-outline" className="w-6 h-6" />
              {unreadNotes > 0 ? (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#1F8A4C] text-white text-[10px] leading-4">
                  {unreadNotes}
                </span>
              ) : null}
            </button>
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
              href="../../landplot-mapper/"
              className="text-[11px] tracking-[0.12em] uppercase opacity-90 hover:opacity-100"
            >
              ← App page
            </a>
          </div>
        </header>
      ) : null}

      {/* Keep home map mounted across tabs so the camera stays where the user left it. */}
      <div
        className={`flex-1 min-h-0 flex-col pb-[calc(5.25rem+env(safe-area-inset-bottom))] ${
          tab === "home" ? "flex" : "hidden"
        }`}
        aria-hidden={tab !== "home"}
      >
        <div className="flex-1 min-h-0 flex items-stretch gap-2 px-2 pt-2">
          <aside className="hidden lg:flex shrink-0 w-[160px] self-stretch min-h-0 overflow-hidden pointer-events-auto">
            <WebAdSlot slot="vertical" fillRail className="h-full w-full" />
          </aside>
          <div className="flex-1 min-h-0 min-w-0 relative flex flex-col gap-2">
            <div className="lg:hidden sticky top-0 z-[15] shrink-0 px-0 py-1 bg-[#F7F5F2]">
              <WebAdSlot slot="banner" />
            </div>
            <div className="flex-1 min-h-0 min-w-0 relative">
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              className="absolute top-14 left-3 z-[20] w-10 h-10 rounded-full bg-white/95 shadow flex items-center justify-center"
              title="Notifications"
              aria-label="Notifications"
            >
              <Icon icon="mdi:bell-outline" className="w-5 h-5" style={{ color: ink }} />
              {unreadNotes > 0 ? (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#1F8A4C] text-white text-[10px] leading-4">
                  {unreadNotes}
                </span>
              ) : null}
            </button>
            <PlotGoogleMap
              key={`home-map-${mapSeed}-${activeCountry.code}`}
              points={homeMapPoints}
              mode="wgs84"
              fill
              enableDraw
              visible={tab === "home"}
              plotOverlays={homePlotOverlays}
              selectedPlotId={mapPopupId}
              onPlotTap={(id) => {
                setMapPopupId(id);
                setMapMenuOpen(false);
                setMapColorOpen(false);
                rememberFocus(id, plots.find((p) => p.id === id));
              }}
              initialCenter={{
                lat: homeMapView.lat,
                lng: homeMapView.lng,
              }}
              initialZoom={homeMapView.zoom}
              autoFitPoints={false}
              initialStyle={
                display.mapType === "normal" ? "roadmap" : display.mapType
              }
              onViewChange={(view) => {
                const next = {
                  ...view,
                  countryCode: display.countryCode,
                };
                setHomeMapView(next);
                persistMapView(next);
              }}
              onDrawComplete={onDrawComplete}
              onBeforeDraw={askDrawDatum}
              onToast={showToast}
            />
            {mapPopupPlot && tab === "home" ? (
              <div className="absolute left-3 right-3 bottom-3 z-[1100] max-w-md mx-auto rounded-2xl bg-white/98 shadow-xl border border-[#E2DDD4] p-3 pointer-events-auto">
                <div className="flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-[15px] truncate">
                      {mapPopupPlot.name || "Untitled plot"}
                    </p>
                    {mapPopupPlot.referenceNumber ? (
                      <p className="text-[11px] opacity-70 mt-0.5 truncate">
                        Ref {mapPopupPlot.referenceNumber}
                      </p>
                    ) : null}
                    <p className="text-[12px] opacity-80 mt-0.5">
                      Area{" "}
                      {formatAreaPref(
                        mapPopupPlot.areaSquareMeters,
                        display.areaUnit,
                      )}{" "}
                      · Perimeter{" "}
                      {formatLengthPref(
                        mapPopupPlot.perimeterMeters,
                        display.lengthUnit,
                      )}
                    </p>
                    <p className="text-[11px] mt-0.5 opacity-70">
                      Points: {mapPopupPlot.points?.length ?? 0}
                      {" · "}
                      Pictures: {mapPopupPlot.pictures?.length ?? 0}
                      {(mapPopupPlot.pictures?.length ?? 0) > 0
                        ? " attached"
                        : ""}
                    </p>
                    {mapPopupPlot.notes ? (
                      <p className="text-[12px] mt-1 line-clamp-2 opacity-80">
                        {mapPopupPlot.notes}
                      </p>
                    ) : null}
                  </div>
                  <div className="relative shrink-0">
                    <ActionButton
                      className="w-9 h-9 rounded-full flex items-center justify-center border border-[#E2DDD4]"
                      aria-label="More plot actions"
                      title="More plot actions"
                      onClick={() => setMapMenuOpen((v) => !v)}
                    >
                      <Icon icon="mdi:dots-vertical" className="w-5 h-5" />
                    </ActionButton>
                    {mapMenuOpen ? (
                      <ul className="absolute right-0 bottom-[calc(100%+4px)] z-10 min-w-[11.5rem] rounded-xl bg-white shadow-lg border border-black/10 overflow-hidden py-1">
                        {(
                          [
                            ["color", "Change color"],
                            ...SAVE_FILE_KINDS,
                            ["delete", "Delete"],
                          ] as const
                        ).map(([id, label]) => (
                          <li key={id}>
                            <ActionButton
                              className="w-full text-left px-3 py-2 text-[13px] hover:bg-black/5 rounded-none hover:scale-100"
                              style={{
                                color: id === "delete" ? "#8b2e2e" : ink,
                              }}
                              title={label}
                              busyLabel="Saving…"
                              onClick={async () => {
                                const p = mapPopupPlot;
                                if (id === "color") {
                                  setMapMenuOpen(false);
                                  setMapColorOpen(true);
                                  return;
                                }
                                if (
                                  id === "kml" ||
                                  id === "csv" ||
                                  id === "xlsx" ||
                                  id === "kmz" ||
                                  id === "package"
                                ) {
                                  const status = await exportSaved(p, id);
                                  toastAfterExport(
                                    status,
                                    `${label.replace(/^Save /, "")} saved.`,
                                  );
                                  setMapMenuOpen(false);
                                  return;
                                }
                                if (id === "delete") {
                                  setMapMenuOpen(false);
                                  const ok = await askConfirm(
                                    `Delete “${p.name || "plot"}”?`,
                                    { confirmLabel: "Delete" },
                                  );
                                  if (!ok) return;
                                  deletePlot(p.id);
                                  setMapPopupId(null);
                                  showToast("Plot deleted.", "info");
                                }
                              }}
                            >
                              {label}
                            </ActionButton>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                  <ActionButton
                    className="w-9 h-9 rounded-full flex items-center justify-center opacity-60"
                    aria-label="Close"
                    title="Close"
                    onClick={() => {
                      setMapPopupId(null);
                      setMapMenuOpen(false);
                      setMapColorOpen(false);
                    }}
                  >
                    <Icon icon="mdi:close" className="w-5 h-5" />
                  </ActionButton>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <ActionButton
                    className="h-10 rounded-xl text-white text-[12px] font-semibold"
                    style={{ background: ink }}
                    title="Open plot details"
                    onClick={() => {
                      openDetailFromSaved(mapPopupPlot);
                      setMapPopupId(null);
                    }}
                  >
                    Details
                  </ActionButton>
                  <ActionButton
                    className="h-10 rounded-xl border text-[12px] font-semibold"
                    style={{ borderColor: ink, color: ink }}
                    title="Edit plot shape"
                    onClick={() => {
                      startMapEdit(mapPopupPlot);
                    }}
                  >
                    Edit
                  </ActionButton>
                  <ActionButton
                    className="h-10 rounded-xl border text-[12px] font-semibold"
                    style={{ borderColor: ink, color: ink }}
                    title="Generate report"
                    onClick={() => {
                      const p = mapPopupPlot;
                      setReportPlot({
                        name: p.name,
                        referenceNumber: p.referenceNumber,
                        notes: p.notes,
                        crs: crsForPlot(p),
                        points: p.points,
                        areaSquareMeters: p.areaSquareMeters,
                        perimeterMeters: p.perimeterMeters,
                        pictures: p.pictures ?? [],
                        fillColor: p.fillColor,
                        strokeColor: p.strokeColor,
                      });
                      setMapPopupId(null);
                    }}
                  >
                    Report
                  </ActionButton>
                </div>
              </div>
            ) : null}
            </div>
          </div>
          <aside className="hidden lg:flex shrink-0 w-[160px] self-stretch min-h-0 overflow-hidden pointer-events-auto">
            <WebAdSlot slot="vertical" fillRail className="h-full w-full" />
          </aside>
        </div>
      </div>

      {tab !== "home" ? (
        <div
          className="flex-1 min-h-0 flex flex-col pb-[calc(5.25rem+env(safe-area-inset-bottom))]"
        >
          <div className="flex-1 min-h-0 flex items-stretch gap-2 px-2 pt-2 overflow-hidden">
          <aside className="hidden lg:flex shrink-0 w-[160px] self-stretch min-h-0 overflow-hidden pointer-events-auto">
            <WebAdSlot slot="vertical" fillRail className="h-full w-full" />
          </aside>

          <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
            <div className="lg:hidden sticky top-0 z-[15] shrink-0 px-0 pb-2 bg-[#F7F5F2]">
              <WebAdSlot slot="banner" />
            </div>
            {tab === "new" && (
              <>
              <section
                ref={newPlotScrollRef}
                className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-4 pb-3 touch-pan-y"
              >
                <div>
                  <p className="text-[15px] font-bold leading-snug">
                    {describeCrs(crs)}
                  </p>
                  <button
                    type="button"
                    onClick={() => openCrsFrom("new")}
                    className="mt-1 text-[14px] text-left"
                    style={{ color: ink }}
                  >
                    Change coordinate system
                  </button>
                </div>

                <ImportMenu onChoice={handleImportChoice} onToast={showToast} />
                <button
                  type="button"
                  onClick={() => setPasteOpen(true)}
                  className="h-11 w-full rounded-xl border text-[13px] font-semibold"
                  style={{ borderColor: ink, color: ink }}
                >
                  Paste coordinates
                </button>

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
                  <p className="px-3 pt-2 text-[11px] opacity-65">
                    Drag the handle to rearrange points (P1, P2…).
                  </p>
                  <table className="w-full text-[13px]">
                    <thead style={{ background: `${ink}12` }}>
                      <tr>
                        <th className="p-2 w-10" aria-label="Reorder" />
                        <th className="p-2 text-left">Point</th>
                        <th className="p-2 text-left">{xLabel}</th>
                        <th className="p-2 text-left">{yLabel}</th>
                        <th className="p-2" />
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, rowIndex) => {
                        const dragging = dragRowId === row.id;
                        const over =
                          dragOverRowId === row.id && dragRowId !== row.id;
                        return (
                        <tr
                          key={row.id}
                          draggable
                          onDragStart={(e) => {
                            if (!dragRowFromHandleRef.current) {
                              e.preventDefault();
                              return;
                            }
                            setDragRowId(row.id);
                            e.dataTransfer.effectAllowed = "move";
                            e.dataTransfer.setData("text/plain", row.id);
                          }}
                          onDragOver={(e) => {
                            if (!dragRowId) return;
                            e.preventDefault();
                            e.dataTransfer.dropEffect = "move";
                            if (dragOverRowId !== row.id) {
                              setDragOverRowId(row.id);
                            }
                          }}
                          onDragLeave={() => {
                            if (dragOverRowId === row.id) {
                              setDragOverRowId(null);
                            }
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const fromId =
                              e.dataTransfer.getData("text/plain") ||
                              dragRowId;
                            if (fromId) reorderRows(fromId, row.id);
                            setDragRowId(null);
                            setDragOverRowId(null);
                            dragRowFromHandleRef.current = false;
                          }}
                          onDragEnd={() => {
                            setDragRowId(null);
                            setDragOverRowId(null);
                            dragRowFromHandleRef.current = false;
                          }}
                          className={`border-t border-[#E2DDD4] ${
                            dragging
                              ? "opacity-50 bg-[#8C6A3D]/10"
                              : over
                                ? "bg-[#1F4E5F]/10"
                                : ""
                          }`}
                        >
                          <td className="p-1.5 w-10">
                            <button
                              type="button"
                              title="Drag to rearrange"
                              aria-label="Drag to rearrange"
                              className="w-9 h-9 rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing opacity-70 hover:opacity-100"
                              onClick={(e) => e.preventDefault()}
                              onPointerDown={() => {
                                dragRowFromHandleRef.current = true;
                              }}
                              onPointerUp={() => {
                                if (!dragRowId) {
                                  dragRowFromHandleRef.current = false;
                                }
                              }}
                            >
                              <Icon
                                icon="mdi:drag-vertical"
                                className="w-5 h-5"
                              />
                            </button>
                          </td>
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
                              ref={
                                rowIndex === rows.length - 1
                                  ? lastRowXRef
                                  : undefined
                              }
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
                        );
                      })}
                    </tbody>
                  </table>
                  <div className="p-3 border-t border-[#E2DDD4]">
                    <button
                      ref={addRowButtonRef}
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

              </section>
              <div
                className="shrink-0 flex gap-2 pt-2 pb-2 border-t border-[#E2DDD4]"
                style={{ background: paper }}
              >
                <button
                  type="button"
                  onClick={() => {
                    void askConfirm("Clear this form? Saved plots stay.", {
                      confirmLabel: "Clear",
                    }).then((ok) => {
                      if (ok) clearDraft();
                    });
                  }}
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
              <section className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-3 pb-4 touch-pan-y">
                <input
                  value={savedQuery}
                  onChange={(e) => setSavedQuery(e.target.value)}
                  placeholder="Search name or reference"
                  className="w-full h-11 px-3 rounded-xl border border-[#E2DDD4] bg-white text-[14px]"
                />
                <p className="text-[12px] opacity-70">
                  Tap a plot for details. Drag the handle to rearrange
                  {savedQuery.trim() ? " (clear search first)" : ""}.
                </p>
                <div className="flex gap-2 items-start">
                  <ImportMenu
                    className="flex-1"
                    onChoice={handleImportChoice}
                    onToast={showToast}
                  />
                  <div className="relative flex-1">
                    <details className="group">
                      <summary
                        className="h-11 list-none rounded-xl border text-[13px] inline-flex w-full items-center justify-center gap-1 cursor-pointer transition hover:brightness-95 hover:scale-[1.01] hover:shadow-sm"
                        style={{ borderColor: ink, color: ink }}
                        title="Save plots as a file"
                      >
                        <Icon
                          icon="mdi:content-save-outline"
                          className="w-5 h-5"
                        />
                        Save plots
                      </summary>
                      <ul className="absolute left-0 right-0 top-[calc(100%+4px)] z-[40] rounded-xl bg-white shadow-lg border border-black/10 overflow-hidden py-1">
                        {SAVE_FILE_KINDS.map(([id, label]) => (
                          <li key={id}>
                            <ActionButton
                              disabled={!plots.length}
                              onClick={() => beginExport(id)}
                              className="w-full text-left px-4 py-2.5 text-[14px] hover:bg-black/5 rounded-none hover:scale-100"
                              style={{ color: ink }}
                              title={label}
                              busyLabel="Preparing…"
                            >
                              {label}
                            </ActionButton>
                          </li>
                        ))}
                      </ul>
                    </details>
                  </div>
                </div>

                {filteredPlots.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#E2DDD4] p-8 text-center text-[14px] opacity-70">
                    {plots.length === 0
                      ? copy.noPlotsYet
                      : "No saved plot matches that search."}
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {filteredPlots.map((plot) => {
                      const canDrag = !savedQuery.trim();
                      const dragging = dragPlotId === plot.id;
                      const over = dragOverPlotId === plot.id && dragPlotId !== plot.id;
                      return (
                      <li
                        key={plot.id}
                        draggable={canDrag}
                        onDragStart={(e) => {
                          if (!canDrag || !dragFromHandleRef.current) {
                            e.preventDefault();
                            return;
                          }
                          setDragPlotId(plot.id);
                          e.dataTransfer.effectAllowed = "move";
                          e.dataTransfer.setData("text/plain", plot.id);
                        }}
                        onDragOver={(e) => {
                          if (!canDrag || !dragPlotId) return;
                          e.preventDefault();
                          e.dataTransfer.dropEffect = "move";
                          if (dragOverPlotId !== plot.id) {
                            setDragOverPlotId(plot.id);
                          }
                        }}
                        onDragLeave={() => {
                          if (dragOverPlotId === plot.id) {
                            setDragOverPlotId(null);
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          const fromId =
                            e.dataTransfer.getData("text/plain") || dragPlotId;
                          if (fromId) reorderSavedPlots(fromId, plot.id);
                          setDragPlotId(null);
                          setDragOverPlotId(null);
                          dragFromHandleRef.current = false;
                        }}
                        onDragEnd={() => {
                          setDragPlotId(null);
                          setDragOverPlotId(null);
                          dragFromHandleRef.current = false;
                        }}
                        className={`rounded-xl border bg-white p-3 flex items-center gap-2 transition-shadow select-none ${
                          dragging
                            ? "opacity-60 border-[#8C6A3D] shadow-md"
                            : over
                              ? "border-[#1F4E5F] shadow-sm ring-2 ring-[#1F4E5F]/20"
                              : "border-[#E2DDD4]"
                        }`}
                      >
                        <button
                          type="button"
                          title={
                            canDrag
                              ? "Drag to rearrange"
                              : "Clear search to rearrange"
                          }
                          aria-label="Drag to rearrange"
                          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                            canDrag
                              ? "cursor-grab active:cursor-grabbing opacity-70 hover:opacity-100"
                              : "opacity-30 cursor-not-allowed"
                          }`}
                          onClick={(e) => e.preventDefault()}
                          onPointerDown={() => {
                            if (canDrag) dragFromHandleRef.current = true;
                          }}
                          onPointerUp={() => {
                            if (!dragPlotId) dragFromHandleRef.current = false;
                          }}
                        >
                          <Icon icon="mdi:drag-vertical" className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openDetailFromSaved(plot)}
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
                            void askConfirm("Delete this coordinate list?", {
                              confirmLabel: "Delete",
                            }).then((ok) => {
                              if (!ok) return;
                              deletePlot(plot.id);
                              showToast("Plot deleted.", "info");
                            });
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
                      );
                    })}
                  </ul>
                )}

              </section>
            )}

            {tab === "settings" && (
              <section className="flex-1 min-h-0 overflow-y-auto space-y-3 pb-4">
                <details
                  className="rounded-2xl border border-[#E2DDD4] bg-white overflow-hidden"
                  open={crsReturn ? true : undefined}
                >
                  <summary className="px-4 py-3 font-semibold cursor-pointer list-none flex items-center justify-between">
                    <span>Coordinate system in use</span>
                    <Icon icon="mdi:chevron-down" className="w-5 h-5 opacity-60" />
                  </summary>
                  <div className="px-4 pb-4 space-y-3 border-t border-[#E2DDD4] pt-3">
                    <div className="rounded-xl border border-[#E2DDD4] bg-[#f7f5f2] px-3 py-2 text-[14px] font-bold">
                      {describeCrs(
                        crsPickForPlot && crsReturnDetail
                          ? crsReturnDetail.crs
                          : crs,
                      )}
                    </div>
                    {crsReturn ? (
                      <p className="text-[12px] opacity-80">
                        Choose a system, then you return to the page you were
                        working on.
                      </p>
                    ) : null}
                    <p className="text-[12px] opacity-80">
                      Country: <strong>{activeCountry.name}</strong>
                    </p>
                    <label className="block text-[13px]">
                      Search country or system
                      <input
                        value={crsSearch}
                        onChange={(e) => {
                          setCrsSearch(e.target.value);
                          setCountryListOpen(true);
                        }}
                        onFocus={() => setCountryListOpen(true)}
                        placeholder="Search country or system"
                        autoComplete="off"
                        className="mt-1 w-full h-11 px-3 rounded-xl border border-[#E2DDD4] bg-white text-[14px]"
                      />
                    </label>
                    {countryListOpen ? (
                      <ul className="max-h-48 overflow-y-auto rounded-xl border border-[#E2DDD4] bg-white">
                        {countrySuggestions.length ? (
                          countrySuggestions.map((country) => {
                            const active = country.code === display.countryCode;
                            return (
                              <li key={country.code}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateDisplay({ countryCode: country.code });
                                    setCrsSearch(country.name);
                                    setCountryListOpen(false);
                                  }}
                                  className="w-full text-left px-3 py-2.5 text-[14px] flex items-center justify-between"
                                  style={{
                                    background: active ? `${ink}14` : "#fff",
                                  }}
                                >
                                  <span>{country.name}</span>
                                  <span className="text-[12px] opacity-60">
                                    {country.code}
                                  </span>
                                </button>
                              </li>
                            );
                          })
                        ) : (
                          <li className="px-3 py-2.5 text-[13px] opacity-70">
                            No country matches that search.
                          </li>
                        )}
                      </ul>
                    ) : null}
                    <ul className="space-y-2">
                      {filteredSystems.map((preset) => {
                        const active = sameCrs(
                          preset,
                          crsPickForPlot && crsReturnDetail
                            ? crsReturnDetail.crs
                            : crs,
                        );
                        return (
                          <li key={preset.id}>
                            <button
                              type="button"
                              onClick={() => pickCrs(preset)}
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

                <details className="rounded-2xl border border-[#E2DDD4] bg-white overflow-hidden">
                  <summary className="px-4 py-3 font-semibold cursor-pointer list-none flex items-center justify-between">
                    <span>Display</span>
                    <Icon icon="mdi:chevron-down" className="w-5 h-5 opacity-60" />
                  </summary>
                  <div className="px-4 pb-4 space-y-3 border-t border-[#E2DDD4] pt-3">
                    <label className="block text-[13px]">
                      Country
                      <select
                        value={display.countryCode}
                        onChange={(e) =>
                          updateDisplay({ countryCode: e.target.value })
                        }
                        className="mt-1 w-full h-11 px-3 rounded-xl border border-[#E2DDD4] bg-white text-[14px]"
                      >
                        {COUNTRIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <p className="text-[12px] opacity-70">
                      {copy.savedDisplayHint}
                    </p>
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

                <details
                  className="rounded-2xl border border-[#E2DDD4] bg-white overflow-hidden"
                  open
                >
                  <summary className="px-4 py-3 font-semibold cursor-pointer list-none flex items-center justify-between">
                    <span>Save location</span>
                    <Icon icon="mdi:chevron-down" className="w-5 h-5 opacity-60" />
                  </summary>
                  <div className="px-4 pb-4 space-y-3 border-t border-[#E2DDD4] pt-3">
                    <p className="text-[13px] opacity-80">
                      Choose where PDF reports and exports are saved by default.
                      The folder is remembered across refreshes. After a refresh,
                      Chrome may ask once more to allow writing — that restores
                      access without picking the folder again. On iPhone, Safari
                      uses the share sheet or Files instead of a folder picker.
                    </p>
                    {!exportFolderSupported ? (
                      <p className="text-[13px] rounded-xl border border-[#E2DDD4] bg-[#f7f5f2] px-3 py-2">
                        This browser cannot keep a folder handle. Files will use
                        the normal download bar (Chrome or Edge work best).
                      </p>
                    ) : (
                      <>
                        <div className="rounded-xl border border-[#E2DDD4] bg-[#f7f5f2] px-3 py-2 text-[14px]">
                          <span className="opacity-70 text-[12px] block mb-0.5">
                            Current folder
                          </span>
                          <strong>
                            {exportFolderLabel || "Not set yet"}
                          </strong>
                          {exportFolderLabel &&
                          exportFolderPermission !== "granted" ? (
                            <p className="text-[12px] mt-1 opacity-75">
                              Folder remembered. Click “Allow access” (or save a
                              file) to restore write permission after a refresh.
                            </p>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {exportFolderLabel &&
                          exportFolderPermission !== "granted" ? (
                            <button
                              type="button"
                              disabled={exportFolderBusy}
                              onClick={() => void regrantExportFolder()}
                              className="h-11 px-4 rounded-xl text-white text-[13px] font-semibold inline-flex items-center gap-2 disabled:opacity-60"
                              style={{ background: ink }}
                            >
                              <Icon icon="mdi:shield-check-outline" className="w-5 h-5" />
                              Allow access
                            </button>
                          ) : null}
                          <button
                            type="button"
                            disabled={exportFolderBusy}
                            onClick={() => void chooseExportSaveFolder()}
                            className="h-11 px-4 rounded-xl text-white text-[13px] font-semibold inline-flex items-center gap-2 disabled:opacity-60"
                            style={{ background: ink }}
                          >
                            <Icon icon="mdi:folder-open-outline" className="w-5 h-5" />
                            {exportFolderLabel
                              ? "Change folder"
                              : "Choose folder"}
                          </button>
                          {exportFolderLabel ? (
                            <button
                              type="button"
                              disabled={exportFolderBusy}
                              onClick={() => void clearExportSaveFolder()}
                              className="h-11 px-4 rounded-xl border text-[13px] inline-flex items-center gap-2"
                              style={{ borderColor: ink, color: ink }}
                            >
                              Clear
                            </button>
                          ) : null}
                        </div>
                      </>
                    )}
                  </div>
                </details>

                <details className="rounded-2xl border border-[#E2DDD4] bg-white overflow-hidden">
                  <summary className="px-4 py-3 font-semibold cursor-pointer list-none flex items-center justify-between">
                    <span>About</span>
                    <Icon icon="mdi:chevron-down" className="w-5 h-5 opacity-60" />
                  </summary>
                  <div className="px-4 pb-4 space-y-3 border-t border-[#E2DDD4] pt-3 text-[13px] leading-relaxed whitespace-pre-line">
                    <p>
                      {`What the map is for
LandPlot Mapper helps you record a land plot, see it on the map, and keep its coordinates, area, perimeter, notes, and pictures together. You can enter the corners, draw them, or import a file, then save or share a report.

How your work is kept
${copy.howWorkIsKept}

iPhone
Open this mapper in Safari, tap Share, then Add to Home Screen, then Add. LandPlot Mapper then opens from the Home Screen like an app. Plots stay in that browser. The app page FAQ has the full steps.

How the measurements are made
Area on a projected grid uses the shoelace method in meters. Geographic coordinates are transformed with published datum parameters, including WGS 84 and Adindan where that system is selected, and a local transverse Mercator. The international foot is the exact factor 0.3048 m. These are the published formulas used for this kind of coordinate work.

Developer
Murtessa Afework
Addis Ababa`}
                    </p>
                    <p className="opacity-60 text-[12px]">
                      Version web · 1.0.0 (2026)
                    </p>
                    <a
                      href="../../landplot-mapper/"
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

          <aside className="hidden lg:flex shrink-0 w-[160px] self-stretch min-h-0 overflow-hidden pointer-events-auto">
            <WebAdSlot slot="vertical" fillRail className="h-full w-full" />
          </aside>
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
                      onClick={() => pickCrs(preset)}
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

      {pictureBusy ? (
        <div className="fixed inset-0 z-[9999] bg-black/45 flex items-center justify-center p-3">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-xl p-5 flex items-center gap-3">
            <Icon
              icon="mdi:loading"
              className="w-7 h-7 animate-spin shrink-0"
              style={{ color: ink }}
            />
            <p className="text-[14px]">{pictureBusy}</p>
          </div>
        </div>
      ) : null}

      {zoneDetectOpen ? (
        <div className="fixed inset-0 z-[9999] bg-black/40 flex items-center justify-center p-3">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-xl p-4 space-y-3">
            <h3 className="font-bold text-[16px]">Find the UTM zone</h3>
            <p className="text-[13px] opacity-75">
              Use GPS on this device, or tap a point on the map — same choices
              as the PC and phone apps.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!navigator.geolocation) {
                    showToast("This browser cannot read GPS.", "warn");
                    return;
                  }
                  navigator.geolocation.getCurrentPosition(
                    (pos) => {
                      const next = utmZoneKeepingDatum(
                        crsPickForPlot && crsReturnDetail
                          ? crsReturnDetail.crs
                          : crs,
                        pos.coords.longitude,
                        pos.coords.latitude,
                      );
                      void askConfirm(
                        `Use UTM zone ${next.utmZone}${next.hemisphere} with ${describeCrs(next)}?`,
                        { confirmLabel: "Use this zone", danger: false },
                      ).then((ok) => {
                        if (!ok) return;
                        pickCrs(next, { keepCountry: true });
                        setZoneDetectOpen(false);
                      });
                    },
                    () => {
                      showToast(
                        "Could not read GPS. Allow location, or choose on map.",
                        "warn",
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
                  setZoneDetectOpen(false);
                  setZonePickMapOpen(true);
                }}
                className="h-11 rounded-xl border text-[13px] font-semibold"
                style={{ borderColor: ink, color: ink }}
              >
                Choose on map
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

      {zonePickMapOpen ? (
        <div className="fixed inset-0 z-[9999] flex flex-col bg-black">
          <div
            className="shrink-0 text-white px-3 py-3 flex items-center gap-2"
            style={{ background: ink }}
          >
            <button
              type="button"
              onClick={() => setZonePickMapOpen(false)}
              className="w-10 h-10 rounded-full flex items-center justify-center"
              aria-label="Close"
            >
              <Icon icon="mdi:close" className="w-6 h-6" />
            </button>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-[15px]">Choose on map</p>
              <p className="text-[11px] opacity-80 truncate">
                Tap a point to set the UTM zone
              </p>
            </div>
          </div>
          <div className="flex-1 min-h-0">
            <PlotGoogleMap
              points={[]}
              mode="wgs84"
              fill
              pickMode
              initialStyle={
                display.mapType === "normal" ? "roadmap" : display.mapType
              }
              onPickPoint={(pt) => {
                const next = utmZoneKeepingDatum(
                  crsPickForPlot && crsReturnDetail
                    ? crsReturnDetail.crs
                    : crs,
                  pt.lng,
                  pt.lat,
                );
                void askConfirm(
                  `Use UTM zone ${next.utmZone}${next.hemisphere} with ${describeCrs(next)}?`,
                  {
                    confirmLabel: "Use this zone",
                    danger: false,
                  },
                ).then((ok) => {
                  if (!ok) return;
                  pickCrs(next, { keepCountry: true });
                  setZonePickMapOpen(false);
                });
              }}
              onToast={showToast}
            />
          </div>
        </div>
      ) : null}

      {reviewOpen ? (
        <PlotReviewView
          name={name}
          referenceNumber={reference}
          crs={crs}
          points={rows.filter(
            (r) =>
              Number.isFinite(r.x) &&
              Number.isFinite(r.y) &&
              !(r.x === 0 && r.y === 0),
          )}
          areaPrimary={formatAreaPref(
            geometry.areaSquareMeters,
            display.areaUnit,
          )}
          areaSecondary={
            geometry.areaSquareMeters != null
              ? `${geometry.areaSquareMeters.toFixed(2)} m² · ${(
                  geometry.areaSquareMeters / 10000
                ).toFixed(4)} ha`
              : "—"
          }
          perimeterPrimary={formatLengthPref(
            geometry.perimeterMeters,
            display.lengthUnit,
          )}
          perimeterSecondary={
            geometry.perimeterMeters != null
              ? `${geometry.perimeterMeters.toFixed(2)} m · ${(
                  geometry.perimeterMeters / 1000
                ).toFixed(4)} km`
              : "—"
          }
          errors={geometry.errors}
          warnings={geometry.warnings}
          canUseResults={
            geometry.errors.length === 0 &&
            geometry.areaSquareMeters != null
          }
          plotStyle={DEFAULT_PLOT_STYLE}
          onClose={() => setReviewOpen(false)}
          onSave={savePlot}
          onGenerateReport={() => {
            setReportPlot({
              name: name.trim() || "Untitled plot",
              referenceNumber: reference,
              notes,
              crs,
              points: rows.filter(
                (r) => Number.isFinite(r.x) && Number.isFinite(r.y),
              ),
              areaSquareMeters: geometry.areaSquareMeters,
              perimeterMeters: geometry.perimeterMeters,
              pictures: draftPictures,
            });
          }}
          onExport={(kind) => exportDraft(kind)}
        />
      ) : null}

      {detail ? (
        <PlotDetailView
          plot={detail}
          title={detail.name || "Plot"}
          onClose={() => setDetail(null)}
          onChange={(next) => {
            setDetail(next);
            // Keep pictures (and other detail edits) on the saved plot immediately
            // so attachments stay with the plot after refresh.
            if (detailFromSaved) {
              const result = assessFromCrs(next.points, next.crs);
              const saved: SavedPlot = {
                id: next.id,
                name: next.name.trim() || "Untitled plot",
                referenceNumber: next.referenceNumber.trim(),
                notes: next.notes.trim(),
                mode: isGeographic(next.crs) ? "wgs84" : "meters",
                crsId: next.crs.id,
                crs: next.crs,
                points: next.points,
                areaSquareMeters: result.areaSquareMeters,
                perimeterMeters: result.perimeterMeters,
                createdAt: next.createdAt ?? new Date().toISOString(),
                pictures: [...(next.pictures ?? [])].slice(0, 12),
                fillColor: next.fillColor,
                strokeColor: next.strokeColor,
              };
              setPlots((prev) => {
                const without = prev.filter((p) => p.id !== saved.id);
                const list = [saved, ...without];
                try {
                  savePlots(list);
                } catch {
                  showToast(
                    "Could not save plot metadata. Try removing unused plots.",
                    "error",
                  );
                }
                return list;
              });
              setDraftPictures(saved.pictures ?? []);
            }
          }}
          onSave={persistDetailPlot}
          onChangeSystem={openPlotCrs}
          onEditCoordinates={openPlotForEdit}
          onDuplicate={(d) => {
            duplicatePlot({
              id: d.id,
              name: d.name,
              referenceNumber: d.referenceNumber,
              notes: d.notes,
              mode: d.mode,
              crsId: d.crs.id,
              crs: d.crs,
              points: d.points,
              areaSquareMeters: null,
              perimeterMeters: null,
              createdAt: d.createdAt ?? new Date().toISOString(),
              pictures: d.pictures,
              fillColor: d.fillColor,
              strokeColor: d.strokeColor,
            });
          }}
          onGenerateReport={(d) => {
            setReportPlot({
              name: d.name,
              referenceNumber: d.referenceNumber,
              notes: d.notes,
              crs: d.crs,
              points: d.points,
              pictures: d.pictures,
              fillColor: d.fillColor,
              strokeColor: d.strokeColor,
            });
          }}
          onDelete={
            detailFromSaved
              ? (d) => {
                  void askConfirm("Delete this plot?", {
                    confirmLabel: "Delete",
                  }).then((ok) => {
                    if (!ok) return;
                    deletePlot(d.id);
                    setDetail(null);
                    showToast("Plot deleted.", "info");
                  });
                }
              : undefined
          }
          onExport={async (d, kind) => {
            await showWebInterstitial({ force: true });
            const {
              downloadBytes,
              downloadText,
              plotToCsv,
              plotToKml,
              plotToKmz,
              plotToXlsx,
            } = await loadIo();
            const payload = toExportPlot({
              name: d.name,
              referenceNumber: d.referenceNumber,
              notes: d.notes,
              points: d.points,
              crs: d.crs,
            });
            const base = safeFileBase(d.name);
            try {
              let status:
                | "saved"
                | "cancelled"
                | "downloaded"
                | "denied"
                | undefined;
              if (kind === "csv") {
                status = await downloadText(
                  `${base}.csv`,
                  plotToCsv(payload),
                  "text/csv;charset=utf-8",
                );
              } else if (kind === "kmz") {
                status = await downloadBytes(
                  `${base}.kmz`,
                  plotToKmz(payload),
                  "application/vnd.google-earth.kmz",
                );
              } else if (kind === "xlsx") {
                status = await downloadBytes(
                  `${base}.xlsx`,
                  plotToXlsx(payload),
                  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                );
              } else {
                status = await downloadText(
                  `${base}.kml`,
                  plotToKml(payload),
                  "application/vnd.google-earth.kml+xml",
                );
              }
              toastAfterExport(status, "File saved.");
            } catch (err) {
              showToast(
                err instanceof Error ? err.message : "Save failed.",
                "error",
              );
            }
          }}
        />
      ) : null}

      {reportPlot ? (
        <PlotReportView
          plot={reportPlot}
          onClose={() => setReportPlot(null)}
          onToast={showToast}
        />
      ) : null}

      {mapColorOpen && mapPopupPlot ? (
        <PlotColorPicker
          initial={{
            fill: mapPopupPlot.fillColor || DEFAULT_PLOT_STYLE.fill,
            stroke: mapPopupPlot.strokeColor || DEFAULT_PLOT_STYLE.stroke,
          }}
          onClose={() => setMapColorOpen(false)}
          onApply={(style) => {
            const updated = {
              ...mapPopupPlot,
              fillColor: style.fill,
              strokeColor: style.stroke,
            };
            setPlots((prev) => {
              const next = prev.map((p) =>
                p.id === updated.id ? updated : p,
              );
              savePlots(next);
              return next;
            });
            setMapColorOpen(false);
            showToast("Plot color updated.", "success");
          }}
        />
      ) : null}

      {exportAskOpen && exportKind ? (
        <div className="fixed inset-0 z-[10050] bg-black/40 flex items-center justify-center p-3">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-xl p-4 space-y-3">
            <h3 className="font-bold text-[16px]">Save file</h3>
            <p className="text-[13px] opacity-75">
              {copy.everyPlotAsk}
            </p>
            <label className="block text-[13px]">
              Which plot
              <select
                value={exportPickId}
                onChange={(e) => setExportPickId(e.target.value)}
                className="mt-1 w-full h-11 px-3 rounded-xl border border-[#E2DDD4] bg-white text-[14px]"
              >
                {plots.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name || "Untitled"}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-col gap-2 pt-1">
              <ActionButton
                onClick={() => runExportChoice("one")}
                className="h-11 rounded-xl text-white text-[13px] font-semibold"
                style={{ background: ink }}
                title="Save selected plot"
                busyLabel="Saving…"
              >
                Save selected plot
              </ActionButton>
              <ActionButton
                onClick={() => runExportChoice("all")}
                className="h-11 rounded-xl border text-[13px] font-semibold"
                style={{ borderColor: ink, color: ink }}
                title={`Save all ${plots.length} plots`}
                busyLabel="Saving…"
              >
                Save all {plots.length} plots
              </ActionButton>
              <ActionButton
                onClick={() => {
                  setExportAskOpen(false);
                  setExportKind(null);
                }}
                className="h-10 text-[13px] opacity-70"
                title="Cancel"
              >
                Cancel
              </ActionButton>
            </div>
          </div>
        </div>
      ) : null}

      <AppToast toast={toast} onDismiss={() => setToast(null)} />

      <WebNotifications
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        onUnreadChange={setUnreadNotes}
      />

      {pasteOpen ? (
        <PasteCoordinatesPanel
          onClose={() => setPasteOpen(false)}
          onUse={(points) => {
            setRows(points);
            setPasteOpen(false);
            setTab("new");
            showToast(
              `Read ${points.length} points. Check the table, then Review plot.`,
              "success",
            );
          }}
        />
      ) : null}

      {datumPromptOpen ? (
        <div className="fixed inset-0 z-[10060] bg-black/45 flex items-center justify-center p-3">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-xl p-4 space-y-3">
            <h3 className="font-bold text-[16px]">Which datum are you plotting?</h3>
            <p className="text-[13px] opacity-75">
              Choose the datum of these coordinates before the plot starts.
            </p>
            <button
              type="button"
              onClick={() => setDatumChoice("wgs84")}
              className="w-full text-left rounded-xl px-3 py-3 border"
              style={{
                borderColor: datumChoice === "wgs84" ? ink : "#E2DDD4",
                background: datumChoice === "wgs84" ? `${ink}14` : "#fff",
              }}
            >
              WGS 84
            </button>
            <button
              type="button"
              disabled={!adindanCountry}
              onClick={() => adindanCountry && setDatumChoice("adindan")}
              className="w-full text-left rounded-xl px-3 py-3 border disabled:opacity-50"
              style={{
                borderColor: datumChoice === "adindan" ? ink : "#E2DDD4",
                background: datumChoice === "adindan" ? `${ink}14` : "#fff",
              }}
            >
              <span className="block">Adindan</span>
              <span className="block text-[12px] opacity-70 mt-0.5">
                {adindanCountry
                  ? "Ethiopia, Eritrea, Sudan, and South Sudan."
                  : "Adindan is available for Ethiopia, Eritrea, Sudan, and South Sudan. This country uses WGS 84."}
              </span>
            </button>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => finishDatumPrompt(false)}
                className="h-11 flex-1 rounded-xl border text-[13px]"
                style={{ borderColor: ink, color: ink }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => finishDatumPrompt(true)}
                className="h-11 flex-[1.3] rounded-xl text-white text-[13px] font-semibold"
                style={{ background: ink }}
              >
                Continue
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
            className="w-full max-w-md rounded-2xl bg-white shadow-xl overflow-hidden max-h-[90dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#E2DDD4] shrink-0">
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
            <div className="p-4 space-y-3 overflow-y-auto min-h-0 flex-1">
              {drawEditId ? (
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setDrawAsNew(false);
                      const existing = plots.find((p) => p.id === drawEditId);
                      if (existing) setDrawName(existing.name);
                    }}
                    className="w-full text-left rounded-xl px-3 py-2 border"
                    style={{
                      borderColor: !drawAsNew ? ink : "#E2DDD4",
                      background: !drawAsNew ? `${ink}14` : "#fff",
                    }}
                  >
                    <span className="block font-semibold text-[13px]">
                      Save on this plot
                    </span>
                    <span className="block text-[12px] opacity-70">
                      {plots.find((p) => p.id === drawEditId)?.name || "Saved plot"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawAsNew(true);
                      const existing = plots.find((p) => p.id === drawEditId);
                      if (existing) {
                        setDrawName(`${existing.name} copy`);
                      }
                    }}
                    className="w-full text-left rounded-xl px-3 py-2 border"
                    style={{
                      borderColor: drawAsNew ? ink : "#E2DDD4",
                      background: drawAsNew ? `${ink}14` : "#fff",
                    }}
                  >
                    <span className="block font-semibold text-[13px]">
                      Save as a new plot
                    </span>
                    <span className="block text-[12px] opacity-70">
                      The original stays, and this one gets its own name.
                    </span>
                  </button>
                </div>
              ) : null}
              <label className="block text-[12px] uppercase tracking-[0.12em]">
                Plot name
                <input
                  autoFocus
                  value={drawName}
                  onChange={(e) => setDrawName(e.target.value)}
                  placeholder={
                    drawEditId && !drawAsNew
                      ? "Leave blank to keep the current name"
                      : "Plot name"
                  }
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
              {pendingDrawShift ? (
                <button
                  type="button"
                  onClick={() => setDrawSaveKind("adindan")}
                  className="w-full text-left rounded-xl px-3 py-2 border text-[13px]"
                  style={{
                    borderColor: drawSaveKind === "adindan" ? ink : "#E2DDD4",
                    background: drawSaveKind === "adindan" ? `${ink}14` : "#fff",
                  }}
                >
                  Adindan / UTM zone {pendingDrawZone}N
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setDrawSaveKind("wgsUtm")}
                className="w-full text-left rounded-xl px-3 py-2 border text-[13px]"
                style={{
                  borderColor: drawSaveKind === "wgsUtm" ? ink : "#E2DDD4",
                  background: drawSaveKind === "wgsUtm" ? `${ink}14` : "#fff",
                }}
              >
                WGS 84 / UTM zone {pendingDrawZone}
                {pendingDraw && drawCentroid(pendingDraw).lat >= 0 ? "N" : "S"}
              </button>
              <button
                type="button"
                onClick={() => setDrawSaveKind("wgsGeographic")}
                className="w-full text-left rounded-xl px-3 py-2 border text-[13px]"
                style={{
                  borderColor:
                    drawSaveKind === "wgsGeographic" ? ink : "#E2DDD4",
                  background:
                    drawSaveKind === "wgsGeographic" ? `${ink}14` : "#fff",
                }}
              >
                WGS 84 latitude and longitude
              </button>
              <p className="text-[12px] opacity-70">
                Map corners are converted back to{" "}
                {pendingDrawCrs ? describeCrs(pendingDrawCrs) : "the chosen system"}{" "}
                before save. You can change the name, then save.
              </p>
              {!pendingDrawShift ? (
                <p className="text-[12px] opacity-70">
                  Adindan is available for Ethiopia, Eritrea, Sudan, and South
                  Sudan. This drawing is outside those countries, so it can be
                  saved as WGS 84.
                </p>
              ) : null}
            </div>
            <div className="flex gap-2 p-4 pt-2 border-t border-[#E2DDD4] shrink-0">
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
                  {copy.saveOnThisDevice}
                </button>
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
              <ActionButton
                key={id}
                onClick={() => {
                  if (crsPickForPlot && crsReturnDetail) {
                    setDetail(crsReturnDetail);
                    setCrsReturnDetail(null);
                    setCrsPickForPlot(false);
                    setCrsReturn(null);
                  } else {
                    setCrsReturn(null);
                    setCrsPickForPlot(false);
                  }
                  setTab(id);
                }}
                className="flex flex-col items-center gap-1 py-2.5 text-[11px] rounded-none hover:scale-100"
                title={label}
                style={{
                  color: active ? ink : "#3D4A4F",
                  fontWeight: active ? 700 : 500,
                  background: active ? `${ink}14` : "transparent",
                }}
              >
                <Icon icon={icon} className="w-5 h-5" />
                {label}
              </ActionButton>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

