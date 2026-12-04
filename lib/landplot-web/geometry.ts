/** Planar plot geometry (shoelace + perimeter) for the web mapper. */

import type { CoordinateSettings } from "./crs";
import { isGeographic } from "./crs";

export type PlotPoint = {
  id: string;
  name: string;
  x: number; // easting meters OR longitude
  y: number; // northing meters OR latitude
};

export type GeometryResult = {
  areaSquareMeters: number | null;
  perimeterMeters: number | null;
  errors: string[];
  warnings: string[];
};

const DUP_TOL = 0.001;

function hypot(dx: number, dy: number) {
  return Math.sqrt(dx * dx + dy * dy);
}

function samePoint(a: PlotPoint, b: PlotPoint) {
  return hypot(a.x - b.x, a.y - b.y) <= DUP_TOL;
}

/** Convert WGS84 degrees to a local meter plane centered on the ring. */
export function geographicToLocalMeters(points: PlotPoint[]): PlotPoint[] {
  if (points.length === 0) return [];
  const lat0 = points.reduce((s, p) => s + p.y, 0) / points.length;
  const lon0 = points.reduce((s, p) => s + p.x, 0) / points.length;
  const mPerDegLat = 110540;
  const mPerDegLon = 111320 * Math.cos((lat0 * Math.PI) / 180);
  return points.map((p) => ({
    ...p,
    x: (p.x - lon0) * mPerDegLon,
    y: (p.y - lat0) * mPerDegLat,
  }));
}

export function assessPolygon(
  input: PlotPoint[],
  mode: "meters" | "wgs84",
): GeometryResult {
  const warnings: string[] = [];
  let working = [...input];
  if (working.length >= 2 && samePoint(working[0], working[working.length - 1])) {
    working = working.slice(0, -1);
    warnings.push(
      "The last point repeats the first. It was treated as the closing vertex.",
    );
  }

  if (working.length < 3) {
    return {
      areaSquareMeters: null,
      perimeterMeters: null,
      errors: [
        "A plot needs at least 3 points. The closing corner is added automatically.",
      ],
      warnings,
    };
  }

  const metric =
    mode === "wgs84" ? geographicToLocalMeters(working) : working;

  const errors: string[] = [];
  for (let i = 0; i < metric.length; i++) {
    for (let j = i + 1; j < metric.length; j++) {
      if (samePoint(metric[i], metric[j])) {
        errors.push(
          `${metric[i].name} and ${metric[j].name} are the same location.`,
        );
      }
    }
  }

  let signed = 0;
  let perimeter = 0;
  for (let i = 0; i < metric.length; i++) {
    const n = metric[(i + 1) % metric.length];
    signed += metric[i].x * n.y - n.x * metric[i].y;
    perimeter += hypot(n.x - metric[i].x, n.y - metric[i].y);
  }
  signed /= 2;

  if (Math.abs(signed) < 0.01) {
    errors.push(
      "The polygon area is essentially zero. Points may lie on a line.",
    );
  }

  const usable = errors.length === 0;
  return {
    areaSquareMeters: usable ? Math.abs(signed) : null,
    perimeterMeters: usable ? perimeter : null,
    errors,
    warnings,
  };
}

export function formatArea(m2: number | null): string {
  if (m2 == null || !Number.isFinite(m2)) return "—";
  if (m2 >= 10000) return `${(m2 / 10000).toFixed(4)} ha (${m2.toFixed(2)} m²)`;
  return `${m2.toFixed(2)} m²`;
}

export function formatLength(m: number | null): string {
  if (m == null || !Number.isFinite(m)) return "—";
  return `${m.toFixed(2)} m`;
}

/**
 * Area/perimeter using the CRS stored with the plot (phone/PC PlotReviewService).
 * Geographic → local meter plane from lon/lat. Projected → easting/northing meters.
 */
export function assessFromCrs(
  points: PlotPoint[],
  crs: CoordinateSettings,
): GeometryResult {
  return assessPolygon(points, isGeographic(crs) ? "wgs84" : "meters");
}

export type SideLength = { label: string; meters: number };

/** Side lengths in the plot's own CRS metric space (like phone `plotSides`). */
export function sideLengths(
  points: PlotPoint[],
  crs: CoordinateSettings,
): SideLength[] {
  if (points.length < 2) return [];
  const metric = isGeographic(crs)
    ? geographicToLocalMeters(points)
    : points;
  const out: SideLength[] = [];
  const edgeCount = metric.length >= 3 ? metric.length : metric.length - 1;
  for (let i = 0; i < edgeCount; i++) {
    const j = (i + 1) % metric.length;
    const a = metric[i];
    const b = metric[j];
    out.push({
      // Plain ASCII — Helvetica in jsPDF mangles arrows (→ / -> → !').
      label: `${points[i].name || `P${i + 1}`} to ${
        points[j].name || `P${j + 1}`
      }`,
      meters: hypot(b.x - a.x, b.y - a.y),
    });
  }
  return out;
}
