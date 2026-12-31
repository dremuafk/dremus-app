import {
  makeGeographic,
  makeUtm,
  zoneOf,
  type CoordinateSettings,
  type LinearUnit,
} from "./crs";

export type DrawSaveKind = "adindan" | "wgsUtm" | "wgsGeographic";

export type DrawVertex = { lat: number; lng: number };

function inside(
  lng: number,
  lat: number,
  west: number,
  south: number,
  east: number,
  north: number,
): boolean {
  return lng >= west && lng <= east && lat >= south && lat <= north;
}

/** Same Adindan coverage boxes the phone uses when saving a drawing. */
export function adindanShiftAt(lat: number, lng: number): string | null {
  if (inside(lng, lat, 32.95, 3.42, 47.79, 14.96)) {
    return "epsg-1103";
  }
  if (
    inside(lng, lat, 36.32, 12.46, 43.08, 18.0) ||
    inside(lng, lat, 21.94, 8.62, 38.41, 22.0) ||
    inside(lng, lat, 23.89, 3.51, 35.3, 12.25)
  ) {
    return "epsg-1100";
  }
  return null;
}

export function drawCentroid(vertices: DrawVertex[]): DrawVertex {
  if (!vertices.length) return { lat: 9.03, lng: 38.74 };
  return {
    lat: vertices.reduce((sum, v) => sum + v.lat, 0) / vertices.length,
    lng: vertices.reduce((sum, v) => sum + v.lng, 0) / vertices.length,
  };
}

export function defaultDrawSaveKind(
  vertices: DrawVertex[],
  existing?: CoordinateSettings | null,
): DrawSaveKind {
  if (existing) {
    if (existing.datumFamily === "adindan" && existing.projection === "utm") {
      return "adindan";
    }
    if (existing.projection === "geographic" && existing.datumFamily === "wgs84") {
      return "wgsGeographic";
    }
    if (existing.projection === "utm" && existing.datumFamily === "wgs84") {
      return "wgsUtm";
    }
  }
  const center = drawCentroid(vertices);
  return adindanShiftAt(center.lat, center.lng) ? "adindan" : "wgsUtm";
}

export function crsForDrawSave(
  kind: DrawSaveKind,
  vertices: DrawVertex[],
  shiftId: string | null,
  linearUnit: LinearUnit = "meters",
): CoordinateSettings {
  const center = drawCentroid(vertices);
  const zone = zoneOf(center.lng);
  const hemisphere = center.lat >= 0 ? "N" : "S";
  if (kind === "wgsGeographic") {
    return makeGeographic("wgs84", null, linearUnit);
  }
  if (kind === "adindan") {
    return makeUtm("adindan", zone, "N", shiftId ?? "epsg-1103", linearUnit);
  }
  return makeUtm("wgs84", zone, hemisphere, null, linearUnit);
}
