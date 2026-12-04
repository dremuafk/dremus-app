"use client";

import { useEffect, useRef } from "react";
import type { PlotPoint } from "@/lib/landplot-web/geometry";
import { loadLeaflet } from "@/lib/landplot-web/leaflet-loader";
import "leaflet/dist/leaflet.css";

type Props = {
  points: PlotPoint[]; // lon=x, lat=y WGS84
  center: { lat: number; lng: number };
  /** Half-width of the view in meters (phone report radii). */
  radiusMeters: number;
  label: string;
  fillColor?: string;
  strokeColor?: string;
  className?: string;
  /** CSS height for the map canvas (taller cells for rowspan). */
  mapHeight?: string;
};

function zoomForRadius(lat: number, radiusMeters: number, sizePx: number) {
  const metersPerPixel = (radiusMeters * 2) / Math.max(80, sizePx);
  const zoom = Math.log2(
    (156543.03392 * Math.cos((lat * Math.PI) / 180)) / metersPerPixel,
  );
  return Math.min(20, Math.max(3, zoom));
}

/** Compact Leaflet map for report pages (no draw chrome). */
export default function ReportMapPanel({
  points,
  center,
  radiusMeters,
  label,
  fillColor = "rgba(31, 78, 95, 0.4)",
  strokeColor = "#1F4E5F",
  className = "",
  mapHeight = "220px",
}: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let map: any = null;

    (async () => {
      const L = await loadLeaflet();
      if (cancelled || !hostRef.current) return;
      const size = Math.min(
        hostRef.current.clientWidth || 360,
        hostRef.current.clientHeight || 220,
        520,
      );
      const zoom = zoomForRadius(center.lat, radiusMeters, size);
      map = L.map(hostRef.current, {
        center: [center.lat, center.lng],
        zoom,
        zoomControl: false,
        attributionControl: false,
        dragging: false,
        scrollWheelZoom: false,
        doubleClickZoom: false,
        boxZoom: false,
        keyboard: false,
        touchZoom: false,
        preferCanvas: true,
      });
      // CORS-safe hybrid: satellite + place/road labels (Google tiles taint PDF canvas).
      const imagery = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {
          maxZoom: 19,
          maxNativeZoom: 19,
          crossOrigin: true,
          updateWhenIdle: true,
          keepBuffer: 2,
          attribution: "Esri",
        },
      );
      const roads = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}",
        {
          maxZoom: 19,
          crossOrigin: true,
          opacity: 0.9,
          updateWhenIdle: true,
        },
      );
      const places = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
        {
          maxZoom: 19,
          crossOrigin: true,
          updateWhenIdle: true,
        },
      );
      const labels = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Reference_Overlay/MapServer/tile/{z}/{y}/{x}",
        {
          maxZoom: 19,
          crossOrigin: true,
          updateWhenIdle: true,
        },
      );
      imagery.addTo(map);
      roads.addTo(map);
      places.addTo(map);
      labels.addTo(map);

      const latLngs = points.map((p) => L.latLng(p.y, p.x));
      if (latLngs.length >= 2) {
        L.polygon(latLngs, {
          color: strokeColor,
          weight: 3,
          fillColor,
          fillOpacity: 1,
        }).addTo(map);
      }
      latLngs.forEach((ll: { lat: number; lng: number }) => {
        L.circleMarker(ll, {
          radius: 5,
          color: "#fff",
          weight: 1.5,
          fillColor: strokeColor,
          fillOpacity: 1,
        }).addTo(map);
      });
      L.circleMarker([center.lat, center.lng], {
        radius: 7,
        color: "#fff",
        weight: 2,
        fillColor: "#E53935",
        fillOpacity: 1,
      }).addTo(map);

      const markReady = () => {
        if (cancelled || !hostRef.current) return;
        hostRef.current.dataset.lpMapReady = "1";
      };

      // Give tiles time to paint before print/share.
      requestAnimationFrame(() => map.invalidateSize());
      window.setTimeout(() => map.invalidateSize(), 200);
      window.setTimeout(() => map.invalidateSize(), 800);
      window.setTimeout(() => {
        map.invalidateSize();
        markReady();
      }, 1800);
      const onTileLoad = () => {
        if (cancelled) return;
        map.invalidateSize();
        markReady();
      };
      imagery.on("load", onTileLoad);
      places.on("load", onTileLoad);
      labels.on("load", onTileLoad);
    })();

    return () => {
      cancelled = true;
      if (hostRef.current) delete hostRef.current.dataset.lpMapReady;
      if (map) map.remove();
    };
  }, [points, center.lat, center.lng, radiusMeters, fillColor, strokeColor]);

  const fillParent = mapHeight === "100%" || mapHeight === "100";

  return (
    <div
      className={`rounded-xl overflow-hidden border border-[#E2DDD4] bg-white flex flex-col min-h-0 h-full ${className}`}
    >
      <p
        className="px-3 py-1.5 text-[12px] font-semibold shrink-0"
        style={{ color: "#1F4E5F" }}
      >
        {label}
      </p>
      <div
        ref={hostRef}
        className="w-full flex-1 min-h-0 bg-[#e8eef1] landplot-report-map-host"
        data-lp-map-ready="0"
        style={
          fillParent ? undefined : { height: mapHeight, minHeight: mapHeight }
        }
      />
    </div>
  );
}
