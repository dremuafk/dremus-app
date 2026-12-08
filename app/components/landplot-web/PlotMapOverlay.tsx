"use client";

import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import type { PlotPoint } from "@/lib/landplot-web/geometry";
import type { CoordinateSettings } from "@/lib/landplot-web/crs";
import { pointsForMap } from "@/lib/landplot-web/transform";
import PlotGoogleMap, { type MapPlotOverlay } from "./PlotGoogleMap";

const ink = "#1F4E5F";

type Props = {
  title: string;
  points: PlotPoint[];
  crs: CoordinateSettings;
  fillColor?: string;
  strokeColor?: string;
  areaLabel?: string;
  perimeterLabel?: string;
  notes?: string;
  onClose: () => void;
};

/** Full-screen map centered on the plot — Escape or back closes (phone/PC). */
export default function PlotMapOverlay({
  title,
  points,
  crs,
  fillColor,
  strokeColor,
  areaLabel,
  perimeterLabel,
  notes,
  onClose,
}: Props) {
  const mapPoints = pointsForMap(points, crs);
  const [popupOpen, setPopupOpen] = useState(true);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (popupOpen) {
          setPopupOpen(false);
          return;
        }
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, popupOpen]);

  const overlay: MapPlotOverlay | null = mapPoints.length
    ? {
        id: "detail-plot",
        name: title || "Plot",
        points: mapPoints,
        fillColor,
        strokeColor,
      }
    : null;

  return (
    <div className="fixed inset-0 z-[10050] flex flex-col bg-black">
      <div
        className="shrink-0 text-white px-3 py-3 flex items-center gap-2"
        style={{ background: ink }}
      >
        <button
          type="button"
          onClick={onClose}
          className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
          aria-label="Close map"
        >
          <Icon icon="mdi:close" className="w-6 h-6" />
        </button>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-[15px] truncate">{title || "Plot map"}</p>
          <p className="text-[11px] opacity-80">Tap the plot for details · Esc to close</p>
        </div>
      </div>
      <div className="flex-1 min-h-0 relative">
        {overlay ? (
          <>
            <PlotGoogleMap
              points={mapPoints}
              mode="wgs84"
              fill
              height="100%"
              fillColor={fillColor}
              strokeColor={strokeColor}
              plotOverlays={[overlay]}
              selectedPlotId={popupOpen ? "detail-plot" : null}
              onPlotTap={() => setPopupOpen(true)}
            />
            {popupOpen ? (
              <div className="absolute left-3 right-3 bottom-3 z-[1100] max-w-md mx-auto rounded-2xl bg-white/98 shadow-xl border border-[#E2DDD4] p-3">
                <div className="flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-[15px] truncate" style={{ color: ink }}>
                      {title || "Untitled plot"}
                    </p>
                    {areaLabel || perimeterLabel ? (
                      <p className="text-[12px] opacity-80 mt-0.5" style={{ color: ink }}>
                        {[areaLabel, perimeterLabel].filter(Boolean).join(" · ")}
                      </p>
                    ) : null}
                    <p className="text-[11px] mt-0.5 opacity-70" style={{ color: ink }}>
                      Points: {points.length}
                    </p>
                    {notes ? (
                      <p className="text-[12px] mt-1 line-clamp-3 opacity-80" style={{ color: ink }}>
                        {notes}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="w-9 h-9 rounded-full flex items-center justify-center opacity-60 cursor-pointer"
                    aria-label="Close"
                    onClick={() => setPopupOpen(false)}
                  >
                    <Icon icon="mdi:close" className="w-5 h-5" style={{ color: ink }} />
                  </button>
                </div>
              </div>
            ) : null}
          </>
        ) : (
          <div
            className="h-full flex items-center justify-center bg-white text-[14px] p-6 text-center"
            style={{ color: ink }}
          >
            No mapable coordinates for this coordinate system.
          </div>
        )}
      </div>
    </div>
  );
}
