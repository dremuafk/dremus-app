"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import type { PlotPoint } from "@/lib/landplot-web/geometry";
import { loadLeaflet } from "@/lib/landplot-web/leaflet-loader";
import type { MapStyle } from "@/lib/landplot-web/maps";
import "leaflet/dist/leaflet.css";

export type DrawnVertex = { lat: number; lng: number };

/** Extra saved plots drawn on the home map (clickable). */
export type MapPlotOverlay = {
  id: string;
  name: string;
  points: PlotPoint[]; // lon=x, lat=y
  fillColor?: string;
  strokeColor?: string;
};

type Props = {
  points: PlotPoint[];
  mode: "wgs84" | "meters";
  className?: string;
  height?: string;
  fill?: boolean;
  enableDraw?: boolean;
  /** Tap map once to pick a lat/lng (UTM zone detect). */
  pickMode?: boolean;
  /** Initial basemap; matches Settings “Default map”. */
  initialStyle?: MapStyle;
  /** First paint camera (home starts at world zoom before intro). */
  initialCenter?: { lat: number; lng: number };
  initialZoom?: number;
  /**
   * When set, map starts at initialCenter/zoom then eases into this target
   * (phone/PC home: world → newest plot or country).
   */
  introTarget?: { lat: number; lng: number; zoom: number };
  /** After intro, fit the camera to the plot polygon when possible. */
  fitAfterIntro?: boolean;
  /** When false, never auto fitBounds to overlays (home stays on country view). */
  autoFitPoints?: boolean;
  /** When false, map stays mounted but hidden; used to invalidate size on show. */
  visible?: boolean;
  /** All saved plots to draw (home). Tap fires onPlotTap. */
  plotOverlays?: MapPlotOverlay[];
  /** Currently selected plot — thicker outline / brighter fill. */
  selectedPlotId?: string | null;
  onPlotTap?: (plotId: string) => void;
  /** Persist pan/zoom (debounced by parent). */
  onViewChange?: (view: {
    lat: number;
    lng: number;
    zoom: number;
  }) => void;
  fillColor?: string;
  strokeColor?: string;
  /** Called with closed ring vertices; parent owns the Save dialog. */
  onDrawComplete?: (vertices: DrawnVertex[]) => void;
  onPickPoint?: (point: DrawnVertex) => void;
  onToast?: (text: string, tone?: "success" | "info" | "warn" | "error") => void;
};
const ink = "#1F4E5F";
const brass = "#8C6A3D";

const LAYER_CHOICES = [
  ["hybrid", "Hybrid"],
  ["satellite", "Satellite"],
  ["roadmap", "Standard"],
  ["terrain", "Terrain"],
] as const;

function tileUrl(style: MapStyle): string {
  const layer =
    style === "satellite"
      ? "s"
      : style === "hybrid"
        ? "y"
        : style === "terrain"
          ? "p"
          : "m";
  return `https://mt{s}.google.com/vt/lyrs=${layer}&x={x}&y={y}&z={z}`;
}

function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export default function PlotGoogleMap({
  points,
  mode,
  className = "",
  height = "min(62vh, 560px)",
  fill = false,
  enableDraw = false,
  pickMode = false,
  initialStyle = "hybrid",
  initialCenter,
  initialZoom = 15,
  introTarget,
  fitAfterIntro = false,
  autoFitPoints = true,
  visible = true,
  plotOverlays,
  selectedPlotId = null,
  onPlotTap,
  onViewChange,
  fillColor = "rgba(31, 78, 95, 0.4)",
  strokeColor = ink,
  onDrawComplete,
  onPickPoint,
  onToast,
}: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tilesRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const overlayRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const draftLayerRef = useRef<any>(null);

  const drawingRef = useRef(false);
  const closedRef = useRef(false);
  const draftRef = useRef<DrawnVertex[]>([]);
  const onDrawCompleteRef = useRef(onDrawComplete);
  onDrawCompleteRef.current = onDrawComplete;
  const onPickPointRef = useRef(onPickPoint);
  onPickPointRef.current = onPickPoint;
  const onPlotTapRef = useRef(onPlotTap);
  onPlotTapRef.current = onPlotTap;
  const pickModeRef = useRef(pickMode);
  pickModeRef.current = pickMode;
  const onViewChangeRef = useRef(onViewChange);
  onViewChangeRef.current = onViewChange;
  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;
  const skipViewPersistRef = useRef(0);
  const introTargetRef = useRef(introTarget);
  introTargetRef.current = introTarget;
  const introBusyRef = useRef(false);
  const userTookMapRef = useRef(false);
  const glideTokenRef = useRef(0);
  /** Intro runs once per mounted map instance (not when returning to Home). */
  const introPlayedRef = useRef(false);
  const [introDone, setIntroDone] = useState(!introTarget);

  const [style, setStyle] = useState<MapStyle>(initialStyle);
  /** Skip the first style effect — init already added the correct basemap. */
  const skipStyleReloadRef = useRef(true);
  const [error, setError] = useState("");
  const [mapReady, setMapReady] = useState(false);
  /** Basemap painted at least once — overlays wait so first tiles aren't blocked. */
  const [tilesPainted, setTilesPainted] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [closed, setClosed] = useState(false);
  const [draftCount, setDraftCount] = useState(0);

  const syncDraftUi = () => {
    setDraftCount(draftRef.current.length);
    setClosed(closedRef.current);
  };

  const redrawDraft = async () => {
    const map = mapRef.current;
    if (!map) return;
    const L = await loadLeaflet();
    if (draftLayerRef.current) {
      map.removeLayer(draftLayerRef.current);
      draftLayerRef.current = null;
    }
    const draft = draftRef.current;
    if (!drawingRef.current || !draft.length) return;

    const group = L.layerGroup();
    const latLngs = draft.map((p) => L.latLng(p.lat, p.lng));
    draft.forEach((_, i) => {
      group.addLayer(
        L.circleMarker(latLngs[i], {
          radius: i === 0 ? 8 : 6,
          color: "#fff",
          weight: 2,
          fillColor: i === 0 ? brass : ink,
          fillOpacity: 1,
        }),
      );
    });
    if (closedRef.current && latLngs.length >= 3) {
      group.addLayer(
        L.polygon(latLngs, {
          color: ink,
          weight: 2,
          fillColor: ink,
          fillOpacity: 0.28,
        }),
      );
    } else if (latLngs.length >= 2) {
      group.addLayer(
        L.polyline(latLngs, {
          color: ink,
          weight: 2,
          dashArray: "6 6",
        }),
      );
    }
    group.addTo(map);
    draftLayerRef.current = group;
  };

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (drawingRef.current) {
        drawingRef.current = false;
        closedRef.current = false;
        draftRef.current = [];
        setDrawing(false);
        syncDraftUi();
        void redrawDraft();
      } else {
        setExpanded(false);
      }
      setLayersOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);

  useEffect(() => {
    if (mode !== "wgs84") {
      setMapReady(false);
      return;
    }

    let cancelled = false;
    let resize: (() => void) | null = null;

    (async () => {
      try {
        const L = await loadLeaflet();
        if (cancelled || !hostRef.current) return;

        // Wait until the host has a real box — Leaflet fails silently on 0×0.
        const hostReady = async () => {
          const host = hostRef.current;
          if (!host) return false;
          if (host.clientWidth >= 40 && host.clientHeight >= 40) return true;
          await new Promise<void>((resolve) => {
            let done = false;
            const finish = () => {
              if (done) return;
              done = true;
              ro?.disconnect();
              window.clearTimeout(timer);
              resolve();
            };
            const ro =
              typeof ResizeObserver !== "undefined"
                ? new ResizeObserver(() => {
                    if (
                      host.clientWidth >= 40 &&
                      host.clientHeight >= 40
                    ) {
                      finish();
                    }
                  })
                : null;
            ro?.observe(host);
            const timer = window.setTimeout(finish, 2500);
          });
          return Boolean(
            hostRef.current &&
              hostRef.current.clientWidth >= 40 &&
              hostRef.current.clientHeight >= 40,
          );
        };

        if (!(await hostReady()) || cancelled || !hostRef.current) {
          if (!cancelled) {
            setError("Map area is too small to load. Try expanding the window.");
          }
          return;
        }

        if (mapRef.current) {
          mapRef.current.remove();
          mapRef.current = null;
        }

        const startLat = initialCenter?.lat ?? 9.03;
        const startLng = initialCenter?.lng ?? 38.74;
        const startZoom =
          Number.isFinite(initialZoom) && initialZoom > 0 ? initialZoom : 15;
        // SVG renderer (not Canvas): reliable tap/click hit-testing on plot polygons.
        const map = L.map(hostRef.current, {
          center: [startLat, startLng],
          zoom: startZoom,
          zoomControl: false,
          preferCanvas: false,
        });
        L.control.zoom({ position: "bottomright" }).addTo(map);
        const tiles = L.tileLayer(tileUrl(style), {
          subdomains: ["0", "1", "2", "3"],
          maxZoom: 20,
          updateWhenIdle: false,
          updateWhenZooming: false,
          keepBuffer: 1,
          attribution: "&copy; Google",
        });
        tiles.addTo(map);
        mapRef.current = map;
        tilesRef.current = tiles;
        skipStyleReloadRef.current = true;
        // First paint as soon as any tile arrives (don't wait for full viewport).
        tiles.once("load", () => {
          if (!cancelled) setTilesPainted(true);
        });
        window.setTimeout(() => {
          if (!cancelled) setTilesPainted(true);
        }, 450);

        let persistTimer: number | null = null;
        const emitView = () => {
          if (introBusyRef.current) return;
          const center = map.getCenter();
          const zoom = map.getZoom();
          if (skipViewPersistRef.current > 0) {
            skipViewPersistRef.current -= 1;
            return;
          }
          if (persistTimer != null) window.clearTimeout(persistTimer);
          persistTimer = window.setTimeout(() => {
            onViewChangeRef.current?.({
              lat: center.lat,
              lng: center.lng,
              zoom,
            });
          }, 400);
        };
        map.on("moveend", emitView);
        map.on("zoomend", emitView);
        // Only real user pans cancel the world→plot intro (not programmatic zoom).
        map.on("dragstart", () => {
          if (glideTokenRef.current !== 0) {
            userTookMapRef.current = true;
            glideTokenRef.current += 1;
          }
        });

        setMapReady(true);
        setError("");

        resize = () => map.invalidateSize();
        requestAnimationFrame(resize);
        window.setTimeout(resize, 60);
        window.addEventListener("resize", resize);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Map failed to load");
          setMapReady(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      skipStyleReloadRef.current = true;
      glideTokenRef.current += 1;
      introBusyRef.current = false;
      if (resize) window.removeEventListener("resize", resize);
      if (mapRef.current) {
        mapRef.current.off("moveend");
        mapRef.current.off("zoomend");
        mapRef.current.off("dragstart");
        mapRef.current.remove();
        mapRef.current = null;
        tilesRef.current = null;
        overlayRef.current = null;
        draftLayerRef.current = null;
      }
      setMapReady(false);
      setTilesPainted(false);
    };
    // initialCenter/zoom only seed first paint; remount via parent key to relocate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // World → plot/country intro (phone/PC home: start global, ease into target).
  // Only once per map mount — tab switches must not replay this.
  useEffect(() => {
    const map = mapRef.current;
    const target = introTargetRef.current;
    if (!map || !mapReady || !target) return;
    if (introPlayedRef.current) return;
    if (
      !Number.isFinite(target.lat) ||
      !Number.isFinite(target.lng) ||
      Math.abs(target.lat) > 90 ||
      Math.abs(target.lng) > 180
    ) {
      return;
    }

    introPlayedRef.current = true;
    let cancelled = false;
    const token = ++glideTokenRef.current;
    userTookMapRef.current = false;
    introBusyRef.current = true;
    setIntroDone(false);
    skipViewPersistRef.current = 8;

    const easeInOut = (t: number) =>
      t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

    const stillActive = () =>
      !cancelled &&
      token === glideTokenRef.current &&
      !userTookMapRef.current;

    (async () => {
      const startLat = initialCenter?.lat ?? 8;
      const startLng = initialCenter?.lng ?? 20;
      const startZoom =
        Number.isFinite(initialZoom) && initialZoom > 0 ? initialZoom : 2;
      const endZoom =
        Number.isFinite(target.zoom) && target.zoom > 0 ? target.zoom : 16;

      try {
        map.setView([startLat, startLng], startZoom, { animate: false });
        map.invalidateSize();
      } catch {
        introBusyRef.current = false;
        return;
      }

      await new Promise((r) => window.setTimeout(r, 700));
      if (!stillActive()) {
        introBusyRef.current = false;
        return;
      }

      // Prefer Leaflet flyTo when available; fall back to stepped setView.
      const canFly =
        typeof map.flyTo === "function" &&
        !window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

      if (canFly) {
        try {
          map.flyTo([target.lat, target.lng], endZoom, {
            animate: true,
            duration: 2.6,
            easeLinearity: 0.2,
          });
          await new Promise((r) => window.setTimeout(r, 2800));
        } catch {
          /* fall through to steps */
        }
      }

      if (!stillActive()) {
        introBusyRef.current = false;
        return;
      }

      // Ensure we land exactly on the plot/country even if flyTo was interrupted.
      const steps = canFly ? 1 : 28;
      for (let step = 1; step <= steps; step++) {
        if (!stillActive()) break;
        const t = step / steps;
        const eased = easeInOut(t);
        const lat = startLat + (target.lat - startLat) * eased;
        const lng = startLng + (target.lng - startLng) * eased;
        const zoom = startZoom + (endZoom - startZoom) * eased;
        try {
          map.setView(
            [canFly ? target.lat : lat, canFly ? target.lng : lng],
            canFly ? endZoom : zoom,
            { animate: false },
          );
        } catch {
          break;
        }
        if (!canFly) await new Promise((r) => window.setTimeout(r, 100));
      }

      try {
        map.setView([target.lat, target.lng], endZoom, { animate: false });
        map.invalidateSize();
      } catch {
        /* ignore */
      }

      introBusyRef.current = false;
      if (stillActive()) {
        setIntroDone(true);
        onViewChangeRef.current?.({
          lat: target.lat,
          lng: target.lng,
          zoom: endZoom,
        });
      } else if (!cancelled && token === glideTokenRef.current) {
        setIntroDone(true);
      }
    })();

    return () => {
      cancelled = true;
      // Do not clear introBusy / introPlayed here — remount (new key) resets refs.
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    const host = hostRef.current;
    if (!map || !mapReady || !visible) return;
    let lastW = 0;
    let lastH = 0;
    let debounce: number | undefined;
    const refresh = () => {
      if (!host) {
        map.invalidateSize({ animate: false });
        return;
      }
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (Math.abs(w - lastW) < 2 && Math.abs(h - lastH) < 2) return;
      lastW = w;
      lastH = h;
      map.invalidateSize({ animate: false });
    };
    requestAnimationFrame(refresh);
    const t = window.setTimeout(refresh, 80);
    const t2 = window.setTimeout(refresh, 400);
    let ro: ResizeObserver | undefined;
    if (host && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        if (debounce != null) window.clearTimeout(debounce);
        debounce = window.setTimeout(refresh, 120) as unknown as number;
      });
      ro.observe(host);
    }
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(t2);
      if (debounce != null) window.clearTimeout(debounce);
      ro?.disconnect();
    };
  }, [expanded, fill, mapReady, visible]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || mode !== "wgs84") return;
    // First paint already created tiles with initialStyle — don't tear them down.
    if (skipStyleReloadRef.current) {
      skipStyleReloadRef.current = false;
      return;
    }
    (async () => {
      const L = await loadLeaflet();
      if (tilesRef.current) map.removeLayer(tilesRef.current);
      const tiles = L.tileLayer(tileUrl(style), {
        subdomains: ["0", "1", "2", "3"],
        maxZoom: 20,
        updateWhenIdle: false,
        updateWhenZooming: false,
        keepBuffer: 1,
        attribution: "&copy; Google",
      });
      tiles.addTo(map);
      tilesRef.current = tiles;
      map.invalidateSize();
    })();
  }, [style, mapReady, mode]);

  // Saved plot overlay(s) after first tiles — keep the basemap free to paint first.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !tilesPainted || mode !== "wgs84" || drawing) return;

    let cancelled = false;
    (async () => {
      const L = await loadLeaflet();
      if (cancelled) return;
      if (overlayRef.current) {
        map.removeLayer(overlayRef.current);
        overlayRef.current = null;
      }

      const group = L.layerGroup();
      const allBounds: { lat: number; lng: number }[] = [];

      const drawOne = (
        wgsPoints: PlotPoint[],
        fill: string,
        stroke: string,
        plotId?: string,
        showVertexLabels?: boolean,
        selected?: boolean,
      ) => {
        const latLngs = wgsPoints.map((p) => L.latLng(p.y, p.x));
        latLngs.forEach((ll: { lat: number; lng: number }) => allBounds.push(ll));
        const bindPlotTap = (layer: {
          on: (type: string, fn: (e: unknown) => void) => void;
          bringToFront?: () => void;
        }) => {
          if (!plotId) return;
          const fire = (e: unknown) => {
            const DomEvent = (
              L as {
                DomEvent?: { stop?: (ev: unknown) => void };
              }
            ).DomEvent;
            DomEvent?.stop?.(e);
            onPlotTapRef.current?.(plotId);
          };
          layer.on("click", fire);
        };

        // Polygon first so the filled area is the primary tap target.
        if (latLngs.length >= 2) {
          const poly = L.polygon(latLngs, {
            color: selected ? "#F5C842" : stroke,
            weight: selected ? 4 : 2,
            fill: true,
            fillColor: fill,
            fillOpacity: selected ? 0.85 : 0.55,
            opacity: 1,
            interactive: true,
            bubblingMouseEvents: false,
            className: plotId
              ? selected
                ? "landplot-plot-poly landplot-plot-poly--selected"
                : "landplot-plot-poly"
              : undefined,
          });
          bindPlotTap(poly);
          group.addLayer(poly);
          poly.bringToFront?.();
        }

        wgsPoints.forEach((p, i) => {
          const marker = L.circleMarker(latLngs[i], {
            radius: selected ? 8 : showVertexLabels ? 7 : 5,
            color: "#fff",
            weight: selected ? 3 : 2,
            fillColor: stroke,
            fillOpacity: 1,
            interactive: Boolean(plotId),
            bubblingMouseEvents: false,
            className: plotId ? "landplot-plot-hit" : undefined,
          });
          if (showVertexLabels) {
            marker.bindTooltip(p.name, {
              permanent: true,
              direction: "right",
              offset: [8, 0],
              className: "landplot-map-label",
            });
          }
          bindPlotTap(marker);
          group.addLayer(marker);
        });
      };

      const overlays = plotOverlays?.length
        ? plotOverlays
        : points.length
          ? [
              {
                id: "",
                name: "",
                points,
                fillColor,
                strokeColor,
              } satisfies MapPlotOverlay,
            ]
          : [];

      for (const overlay of overlays) {
        const wgsPoints = overlay.points.filter(
          (p) =>
            Number.isFinite(p.x) &&
            Number.isFinite(p.y) &&
            !(p.x === 0 && p.y === 0),
        );
        if (!wgsPoints.length) continue;
        drawOne(
          wgsPoints,
          overlay.fillColor || fillColor,
          overlay.strokeColor || strokeColor,
          overlay.id || undefined,
          !plotOverlays?.length,
          Boolean(overlay.id && selectedPlotId && overlay.id === selectedPlotId),
        );
      }

      if (!overlays.length) return;
      group.addTo(map);
      overlayRef.current = group;

      const mayFit =
        autoFitPoints &&
        !introBusyRef.current &&
        (!introTargetRef.current || (fitAfterIntro && introDone));
      if (mayFit && allBounds.length) {
        if (allBounds.length === 1) map.setView(allBounds[0], 17);
        else map.fitBounds(L.latLngBounds(allBounds).pad(0.18));
      }
      map.invalidateSize();
    })();

    return () => {
      cancelled = true;
      if (overlayRef.current && mapRef.current) {
        try {
          mapRef.current.removeLayer(overlayRef.current);
        } catch {
          /* ignore */
        }
        overlayRef.current = null;
      }
    };
  }, [
    points,
    plotOverlays,
    selectedPlotId,
    mapReady,
    tilesPainted,
    mode,
    drawing,
    fillColor,
    strokeColor,
    fitAfterIntro,
    autoFitPoints,
    introDone,
  ]);

  // Map click for drawing or single-point pick (stable listener via refs).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (!enableDraw && !pickMode) return;

    const onClick = (e: { latlng: { lat: number; lng: number } }) => {
      const next = { lat: e.latlng.lat, lng: e.latlng.lng };
      if (pickModeRef.current) {
        onPickPointRef.current?.(next);
        return;
      }
      if (!drawingRef.current || closedRef.current) return;
      const prev = draftRef.current;
      const zoom = map.getZoom?.() ?? 15;
      const hit = Math.max(12, 55 * Math.pow(2, 15 - zoom));

      if (prev.length >= 3 && haversineMeters(prev[0], next) <= hit) {
        closedRef.current = true;
        syncDraftUi();
        void redrawDraft();
        return;
      }
      draftRef.current = [...prev, next];
      syncDraftUi();
      void redrawDraft();
    };

    map.on("click", onClick);
    return () => {
      map.off("click", onClick);
    };
  }, [mapReady, enableDraw, pickMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getContainer().style.cursor =
      drawing || pickMode ? "crosshair" : "";
  }, [drawing, pickMode]);

  const startDraw = () => {
    drawingRef.current = true;
    closedRef.current = false;
    draftRef.current = [];
    setDrawing(true);
    syncDraftUi();
    setLayersOpen(false);
    if (overlayRef.current && mapRef.current) {
      mapRef.current.removeLayer(overlayRef.current);
      overlayRef.current = null;
    }
    void redrawDraft();
  };

  const cancelDraw = () => {
    drawingRef.current = false;
    closedRef.current = false;
    draftRef.current = [];
    setDrawing(false);
    syncDraftUi();
    void redrawDraft();
  };

  const undoDraw = () => {
    closedRef.current = false;
    draftRef.current = draftRef.current.slice(0, -1);
    syncDraftUi();
    void redrawDraft();
  };

  const closeRing = () => {
    if (draftRef.current.length < 3) return;
    closedRef.current = true;
    syncDraftUi();
    void redrawDraft();
  };

  const finishDraw = () => {
    const verts = draftRef.current;
    if (verts.length < 3) {
      onToastRef.current?.(
        "Add at least 3 points, then tap Save plot.",
        "warn",
      );
      return;
    }
    // Auto-close if user forgot to tap the first point.
    if (!closedRef.current) {
      closedRef.current = true;
      syncDraftUi();
      void redrawDraft();
    }
    const snapshot = verts.map((v) => ({ ...v }));
    // Hand off to parent Save dialog (must sit above map overlays).
    try {
      onDrawCompleteRef.current?.(snapshot);
    } catch (err) {
      onToastRef.current?.(
        err instanceof Error ? err.message : "Could not open save dialog.",
        "error",
      );
    }
  };

  /** Parent calls this after save/cancel dialog. */
  const resetDrawAfterDialog = () => {
    drawingRef.current = false;
    closedRef.current = false;
    draftRef.current = [];
    setDrawing(false);
    syncDraftUi();
    void redrawDraft();
  };

  // Expose reset via custom event so parent can clear without prop drilling complexity.
  useEffect(() => {
    const handler = () => resetDrawAfterDialog();
    window.addEventListener("landplot-draw-reset", handler);
    return () => window.removeEventListener("landplot-draw-reset", handler);
  });

  if (mode === "meters") {
    return (
      <div
        className={`rounded-xl border border-[#E2DDD4] bg-white p-4 text-[13px] opacity-80 ${className}`}
        style={{ minHeight: 220 }}
      >
        Drawing on the map needs geographic coordinates (lat/lon).
      </div>
    );
  }

  const shellClass = expanded
    ? "fixed inset-0 z-[80] bg-black"
    : fill
      ? `relative w-full h-full min-h-[280px] min-w-0 overflow-hidden isolate ${className}`
      : `relative rounded-xl border border-[#E2DDD4] overflow-hidden ${className}`;

  const canSave = draftCount >= 3;

  return (
    <div className={shellClass}>
      {error ? (
        <div className="p-4 text-[13px] text-[#8b2e2e] bg-white h-full">
          {error}
        </div>
      ) : (
        <div
          ref={hostRef}
          className={
            fill || expanded
              ? "absolute inset-0 w-full h-full bg-[#e8eef1]"
              : "w-full h-full bg-[#e8eef1]"
          }
          style={
            expanded
              ? { minHeight: "100vh" }
              : fill
                ? { minHeight: 280 }
                : { height, minHeight: 360 }
          }
        />
      )}

      {pickMode ? (
        <div className="pointer-events-none absolute top-3 left-3 right-3 z-[1000]">
          <div className="rounded-xl bg-black/70 text-white text-[12px] px-3 py-2 shadow-lg">
            Tap the map to choose a point for the UTM zone.
          </div>
        </div>
      ) : null}

      {enableDraw ? (
        <div className="pointer-events-none absolute top-3 left-3 z-[1000] flex flex-wrap gap-2 max-w-[min(92%,28rem)]">
          {!drawing ? (
            <button
              type="button"
              onClick={startDraw}
              className="pointer-events-auto h-11 px-5 rounded-full shadow-lg border-2 border-white text-[13px] font-bold text-white"
              style={{ background: ink }}
            >
              Draw plot
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={undoDraw}
                disabled={draftCount === 0}
                className="pointer-events-auto h-10 px-4 rounded-full bg-white shadow-lg border border-black/15 text-[12px] font-semibold disabled:opacity-40"
                style={{ color: ink }}
              >
                Undo
              </button>
              {!closed && draftCount >= 3 ? (
                <button
                  type="button"
                  onClick={closeRing}
                  className="pointer-events-auto h-10 px-4 rounded-full bg-white shadow-lg border border-black/15 text-[12px] font-semibold"
                  style={{ color: ink }}
                >
                  Close ring
                </button>
              ) : null}
              <button
                type="button"
                onClick={finishDraw}
                disabled={!canSave}
                className="pointer-events-auto h-10 px-4 rounded-full shadow-lg border-2 border-white text-[12px] font-semibold text-white disabled:opacity-40"
                style={{ background: ink }}
              >
                Save plot
              </button>
              <button
                type="button"
                onClick={cancelDraw}
                className="pointer-events-auto h-10 px-4 rounded-full bg-white shadow-lg border border-black/15 text-[12px] font-semibold"
                style={{ color: brass }}
              >
                Cancel
              </button>
              <span className="pointer-events-none self-center rounded-full bg-black/70 px-3 py-1.5 text-[10px] text-white tracking-[0.06em] uppercase">
                {closed
                  ? "Ring closed · Save plot"
                  : draftCount < 3
                    ? `Tap map (${draftCount}/3+)`
                    : "Close ring or tap first point"}
              </span>
            </>
          )}
        </div>
      ) : null}

      <div className="pointer-events-none absolute top-3 right-3 z-[1000] flex flex-col items-end gap-2">
        <div className="pointer-events-auto relative">
          <button
            type="button"
            aria-label="Map type"
            onClick={() => setLayersOpen((o) => !o)}
            className="w-11 h-11 rounded-full bg-white shadow-lg border-2 border-white flex items-center justify-center"
            style={{ color: ink }}
          >
            <Icon icon="mdi:layers" className="w-6 h-6" />
          </button>
          {layersOpen ? (
            <div className="absolute right-0 top-12 w-40 rounded-xl bg-white shadow-lg border border-black/10 overflow-hidden py-1">
              {LAYER_CHOICES.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setStyle(id);
                    setLayersOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 text-[13px] hover:bg-black/5 flex items-center justify-between"
                  style={{
                    color: ink,
                    fontWeight: style === id ? 700 : 500,
                    background: style === id ? `${ink}14` : undefined,
                  }}
                >
                  {label}
                  {style === id ? (
                    <Icon icon="mdi:check" className="w-4 h-4" />
                  ) : null}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <button
          type="button"
          aria-label={expanded ? "Exit full screen" : "Expand map"}
          onClick={() => {
            setExpanded((v) => !v);
            setLayersOpen(false);
          }}
          className="pointer-events-auto w-11 h-11 rounded-full bg-white shadow-md border border-black/10 flex items-center justify-center"
          style={{ color: ink }}
        >
          <Icon
            icon={expanded ? "mdi:fullscreen-exit" : "mdi:fullscreen"}
            className="w-6 h-6"
          />
        </button>
      </div>
    </div>
  );
}
