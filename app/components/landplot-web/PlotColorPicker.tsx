"use client";

import { useMemo, useState } from "react";

const ink = "#1F4E5F";

/** Same base palette as PC/Android `plot_color_picker.dart`. */
const BASES = [
  "#1F4E5F",
  "#00695C",
  "#2E7D32",
  "#558B2F",
  "#9E9D24",
  "#F9A825",
  "#EF6C00",
  "#E65100",
  "#C62828",
  "#AD1457",
  "#6A1B9A",
  "#4527A0",
  "#283593",
  "#1565C0",
  "#0277BD",
  "#00838F",
  "#6D4C41",
  "#8C6A3D",
  "#455A64",
  "#212121",
  "#D81B60",
  "#E91E63",
  "#8E24AA",
  "#5E35B1",
  "#3949AB",
  "#1E88E5",
  "#039BE5",
  "#00ACC1",
  "#00897B",
  "#43A047",
  "#7CB342",
  "#C0CA33",
  "#FDD835",
  "#FFB300",
  "#FB8C00",
  "#F4511E",
  "#757575",
  "#546E7A",
  "#880E4F",
  "#4A148C",
  "#0D47A1",
  "#006064",
  "#1B5E20",
  "#827717",
  "#BF360C",
  "#3E2723",
];

const DARK = 0.18;
const LIGHT = 0.78;

export type PlotStyle = {
  fill: string;
  stroke: string;
};

export const DEFAULT_PLOT_STYLE: PlotStyle = {
  fill: "rgba(31, 78, 95, 0.4)",
  stroke: "#1F4E5F",
};

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbToHsl(r: number, g: number, b: number) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h /= 6;
  }
  return { h: h * 360, s, l };
}

function hslToRgb(h: number, s: number, l: number) {
  const hh = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hh < 60) [r, g, b] = [c, x, 0];
  else if (hh < 120) [r, g, b] = [x, c, 0];
  else if (hh < 180) [r, g, b] = [0, c, x];
  else if (hh < 240) [r, g, b] = [0, x, c];
  else if (hh < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  };
}

function rgbToHex(r: number, g: number, b: number) {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export function composePlotStyle(
  baseHex: string,
  shade: number,
  opacity: number,
): PlotStyle {
  const { r, g, b } = hexToRgb(baseHex);
  const hsl = rgbToHsl(r, g, b);
  const lightness = DARK + Math.min(1, Math.max(0, shade)) * (LIGHT - DARK);
  const shaded = hslToRgb(hsl.h, hsl.s, lightness);
  const stroke = rgbToHex(shaded.r, shaded.g, shaded.b);
  const a = Math.min(0.82, Math.max(0.22, opacity));
  return {
    stroke,
    fill: `rgba(${shaded.r}, ${shaded.g}, ${shaded.b}, ${a})`,
  };
}

type Props = {
  initial?: PlotStyle;
  onClose: () => void;
  onApply: (style: PlotStyle) => void;
};

export default function PlotColorPicker({
  initial = DEFAULT_PLOT_STYLE,
  onClose,
  onApply,
}: Props) {
  const initialStroke = initial.stroke.startsWith("#")
    ? initial.stroke
    : "#1F4E5F";
  const initHsl = rgbToHsl(...Object.values(hexToRgb(initialStroke)) as [number, number, number]);
  const [base, setBase] = useState(BASES[0]);
  const [shade, setShade] = useState(
    Math.min(1, Math.max(0, (initHsl.l - DARK) / (LIGHT - DARK))),
  );
  const [opacity, setOpacity] = useState(0.4);

  const style = useMemo(
    () => composePlotStyle(base, shade, opacity),
    [base, shade, opacity],
  );

  return (
    <div className="fixed inset-0 z-[9999] bg-black/40 flex items-center justify-center p-3">
      <div className="w-full max-w-sm rounded-2xl bg-white shadow-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2DDD4] flex items-center justify-between">
          <h3 className="font-bold text-[16px]" style={{ color: ink }}>
            Plot color
          </h3>
          <button type="button" onClick={onClose} className="text-[13px] opacity-70">
            Cancel
          </button>
        </div>
        <div className="p-4 space-y-3 max-h-[70vh] overflow-y-auto">
          <div className="flex flex-wrap gap-2">
            {BASES.map((color) => {
              const active = color.toLowerCase() === base.toLowerCase();
              return (
                <button
                  key={color}
                  type="button"
                  onClick={() => setBase(color)}
                  className="w-8 h-8 rounded-full border-2"
                  style={{
                    background: color,
                    borderColor: active ? "#000" : "#fff",
                    borderWidth: active ? 3 : 2,
                  }}
                  aria-label={color}
                />
              );
            })}
          </div>
          <label className="block text-[13px]" style={{ color: ink }}>
            Shade
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={shade}
              onChange={(e) => setShade(Number(e.target.value))}
              className="mt-1 w-full"
            />
          </label>
          <label className="block text-[13px]" style={{ color: ink }}>
            Transparency
            <input
              type="range"
              min={0.22}
              max={0.82}
              step={0.01}
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              className="mt-1 w-full"
            />
          </label>
          <div
            className="h-16 rounded-xl border border-[#E2DDD4] relative overflow-hidden"
            style={{ background: "#e8eef1" }}
          >
            <div
              className="absolute inset-3 rounded-lg border-2"
              style={{ background: style.fill, borderColor: style.stroke }}
            />
          </div>
          <button
            type="button"
            onClick={() => onApply(style)}
            className="w-full h-11 rounded-xl text-white text-[13px] font-semibold"
            style={{ background: ink }}
          >
            Use this color
          </button>
        </div>
      </div>
    </div>
  );
}
