"use client";

import { useMemo, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import type { PlotPoint } from "@/lib/landplot-web/geometry";
import type { CoordinateSettings } from "@/lib/landplot-web/crs";
import { describeCrs } from "@/lib/landplot-web/crs";
import { pointsForMap } from "@/lib/landplot-web/transform";
import PlotGoogleMap from "./PlotGoogleMap";

const ink = "#1F4E5F";
const paper = "#F7F5F2";

export type DetailPlot = {
  id: string;
  name: string;
  referenceNumber: string;
  notes: string;
  mode: "wgs84" | "meters";
  crs: CoordinateSettings;
  points: PlotPoint[];
  areaLabel: string;
  perimeterLabel: string;
  pictures: string[];
  createdAt?: string;
};

type Props = {
  plot: DetailPlot;
  title?: string;
  onClose: () => void;
  onChange: (next: DetailPlot) => void;
  onSave: (plot: DetailPlot) => void;
  onEditCoordinates: (plot: DetailPlot) => void;
  onDelete?: (plot: DetailPlot) => void;
  onExport: (
    plot: DetailPlot,
    kind: "csv" | "kml" | "kmz" | "xlsx",
  ) => void;
};

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read picture."));
    reader.readAsDataURL(file);
  });
}

/** Full-screen plot detail — map, notes, pictures, exports (PC/phone parity). */
export default function PlotDetailView({
  plot,
  title,
  onClose,
  onChange,
  onSave,
  onEditCoordinates,
  onDelete,
  onExport,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const mapPoints = useMemo(
    () => pointsForMap(plot.points, plot.crs),
    [plot.points, plot.crs],
  );

  const patch = (partial: Partial<DetailPlot>) => {
    onChange({ ...plot, ...partial });
  };

  const addPictures = async (files: FileList | null) => {
    if (!files?.length) return;
    const next = [...plot.pictures];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) continue;
      if (next.length >= 8) break;
      try {
        next.push(await fileToDataUrl(file));
      } catch {
        /* skip */
      }
    }
    patch({ pictures: next });
  };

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
        <h1 className="flex-1 font-bold text-[16px] truncate">
          {title || plot.name || "Plot"}
        </h1>
        <button
          type="button"
          onClick={() => onSave(plot)}
          className="w-10 h-10 rounded-full flex items-center justify-center"
          aria-label="Save"
          title="Save"
        >
          <Icon icon="mdi:content-save-outline" className="w-6 h-6" />
        </button>
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="w-10 h-10 rounded-full flex items-center justify-center"
            aria-label="Plot actions"
          >
            <Icon icon="mdi:dots-vertical" className="w-6 h-6" />
          </button>
          {menuOpen ? (
            <ul className="absolute right-0 top-[calc(100%+4px)] z-10 min-w-[11rem] rounded-xl bg-white text-[ink] shadow-lg border border-black/10 overflow-hidden py-1">
              {(
                [
                  ["edit", "Edit coordinates"],
                  ["kmz", "Share KMZ"],
                  ["kml", "Save KML"],
                  ["csv", "Share CSV"],
                  ["xlsx", "Save Excel"],
                  ...(onDelete ? ([["delete", "Delete"]] as const) : []),
                ] as const
              ).map(([id, label]) => (
                <li key={id}>
                  <button
                    type="button"
                    className="w-full text-left px-4 py-2.5 text-[14px] hover:bg-black/5"
                    style={{
                      color: id === "delete" ? "#8b2e2e" : ink,
                    }}
                    onClick={() => {
                      setMenuOpen(false);
                      if (id === "edit") onEditCoordinates(plot);
                      else if (
                        id === "kml" ||
                        id === "kmz" ||
                        id === "csv" ||
                        id === "xlsx"
                      ) {
                        onExport(plot, id);
                      } else if (id === "delete" && onDelete) onDelete(plot);
                    }}
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="p-3 space-y-3 max-w-3xl mx-auto pb-8">
          <p className="font-bold text-[14px]">{describeCrs(plot.crs)}</p>

          <label className="block text-[13px]">
            Plot name
            <input
              value={plot.name}
              onChange={(e) => patch({ name: e.target.value })}
              className="mt-1 w-full h-11 px-3 rounded-xl border border-[#E2DDD4] bg-white"
            />
          </label>
          <label className="block text-[13px]">
            Reference number
            <input
              value={plot.referenceNumber}
              onChange={(e) => patch({ referenceNumber: e.target.value })}
              className="mt-1 w-full h-11 px-3 rounded-xl border border-[#E2DDD4] bg-white"
            />
          </label>
          <label className="block text-[13px]">
            Notes
            <textarea
              value={plot.notes}
              onChange={(e) => patch({ notes: e.target.value })}
              rows={3}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E2DDD4] bg-white"
            />
          </label>

          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className="font-bold text-[14px]">Pictures</h2>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="h-9 px-3 rounded-xl border text-[12px] font-semibold"
                style={{ borderColor: ink, color: ink }}
              >
                Add picture
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  void addPictures(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>
            {plot.pictures.length === 0 ? (
              <p className="text-[12px] opacity-70">
                No pictures yet. Add site photos like on the phone and PC apps.
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {plot.pictures.map((src, i) => (
                  <div key={`${i}-${src.slice(0, 24)}`} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`Plot picture ${i + 1}`}
                      className="w-full aspect-square object-cover rounded-xl border border-[#E2DDD4]"
                    />
                    <button
                      type="button"
                      className="absolute top-1 right-1 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center"
                      onClick={() =>
                        patch({
                          pictures: plot.pictures.filter((_, j) => j !== i),
                        })
                      }
                      aria-label="Remove picture"
                    >
                      <Icon icon="mdi:close" className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <p className="text-[13px]">Area {plot.areaLabel}</p>
          <p className="text-[13px]">Perimeter {plot.perimeterLabel}</p>

          <div className="rounded-xl overflow-hidden border border-[#E2DDD4] min-h-[280px]">
            {mapPoints.length ? (
              <PlotGoogleMap
                points={mapPoints}
                mode="wgs84"
                height="min(55vh, 420px)"
              />
            ) : (
              <div className="p-4 text-[13px] opacity-80 bg-white">
                No mapable coordinates yet. Check the CRS and points, then try
                again.
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSave(plot)}
            className="w-full h-11 rounded-xl text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2"
            style={{ background: ink }}
          >
            <Icon icon="mdi:content-save" className="w-5 h-5" />
            Save on this computer
          </button>

          <button
            type="button"
            onClick={() => onEditCoordinates(plot)}
            className="w-full h-11 rounded-xl border text-[13px] font-semibold"
            style={{ borderColor: ink, color: ink }}
          >
            Edit coordinates
          </button>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onExport(plot, "kml")}
              className="h-10 px-3 rounded-xl border text-[12px]"
              style={{ borderColor: ink }}
            >
              Save KML
            </button>
            <button
              type="button"
              onClick={() => onExport(plot, "kmz")}
              className="h-10 px-3 rounded-xl border text-[12px]"
              style={{ borderColor: ink }}
            >
              Save KMZ
            </button>
            <button
              type="button"
              onClick={() => onExport(plot, "csv")}
              className="h-10 px-3 rounded-xl border text-[12px]"
              style={{ borderColor: ink }}
            >
              Share CSV
            </button>
            <button
              type="button"
              onClick={() => onExport(plot, "xlsx")}
              className="h-10 px-3 rounded-xl border text-[12px]"
              style={{ borderColor: ink }}
            >
              Save Excel
            </button>
          </div>

          <h2 className="font-bold text-[14px] pt-2">Original coordinates</h2>
          <div className="overflow-x-auto rounded-xl border border-[#E2DDD4] bg-white">
            <table className="w-full text-[12px]">
              <thead style={{ background: `${ink}12` }}>
                <tr>
                  <th className="p-2 text-left">Point</th>
                  <th className="p-2 text-left">X</th>
                  <th className="p-2 text-left">Y</th>
                </tr>
              </thead>
              <tbody>
                {plot.points.map((p) => (
                  <tr key={p.id} className="border-t border-[#E2DDD4]">
                    <td className="p-2">{p.name}</td>
                    <td className="p-2">{p.x}</td>
                    <td className="p-2">{p.y}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
