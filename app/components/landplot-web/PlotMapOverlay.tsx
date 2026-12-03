"use client";

import { useEffect } from "react";
import { Icon } from "@iconify/react";
import type { PlotPoint } from "@/lib/landplot-web/geometry";
import type { CoordinateSettings } from "@/lib/landplot-web/crs";
import { pointsForMap } from "@/lib/landplot-web/transform";
import PlotGoogleMap from "./PlotGoogleMap";

const ink = "#1F4E5F";

type Props = {
  title: string;
  points: PlotPoint[];
  crs: CoordinateSettings;
  fillColor?: string;
  strokeColor?: string;
  onClose: () => void;
};

/** Full-screen map centered on the plot — Escape or back closes (phone/PC). */
export default function PlotMapOverlay({
  title,
  points,
  crs,
  fillColor,
  strokeColor,
  onClose,
}: Props) {
  const mapPoints = pointsForMap(points, crs);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[10050] flex flex-col bg-black">
      <div
        className="shrink-0 text-white px-3 py-3 flex items-center gap-2"
        style={{ background: ink }}
      >
        <button
          type="button"
          onClick={onClose}
          className="w-10 h-10 rounded-full flex items-center justify-center"
          aria-label="Close map"
        >
          <Icon icon="mdi:close" className="w-6 h-6" />
        </button>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-[15px] truncate">{title || "Plot map"}</p>
          <p className="text-[11px] opacity-80">Press Esc to close</p>
        </div>
      </div>
      <div className="flex-1 min-h-0">
        {mapPoints.length ? (
          <PlotGoogleMap
            points={mapPoints}
            mode="wgs84"
            fill
            height="100%"
            fillColor={fillColor}
            strokeColor={strokeColor}
          />
        ) : (
          <div className="h-full flex items-center justify-center bg-white text-[14px] p-6 text-center" style={{ color: ink }}>
            No mapable coordinates for this coordinate system.
          </div>
        )}
      </div>
    </div>
  );
}
