import proj4 from "proj4";
import type { CoordinateSettings } from "./crs";
import { describeCrs, isGeographic, metersToEntered, pointsToMeters } from "./crs";
import type { PlotPoint } from "./geometry";

export type GeoVertex = {
  name: string;
  enteredX: number;
  enteredY: number;
  longitude: number;
  latitude: number;
};

/** Clarke 1880 (RGS) — same constants as PC/phone CrsCatalog (not clrk80 alias). */
const CLARKE_1880_RGS_A = 6378249.145;
const CLARKE_1880_RGS_RF = 293.465;

const ADINDAN_SHIFTS: Record<string, { dx: number; dy: number; dz: number }> = {
  "epsg-1103": { dx: -165, dy: -11, dz: 206 }, // Ethiopia (app default)
  "epsg-1100": { dx: -166, dy: -15, dz: 204 }, // regional mean
};

function centralMeridianDegrees(zone: number): number {
  return 6 * zone - 183;
}

function towgs84Clause(transformationId: string | null | undefined): string {
  const id = transformationId && ADINDAN_SHIFTS[transformationId]
    ? transformationId
    : "epsg-1103";
  const t = ADINDAN_SHIFTS[id];
  return `+towgs84=${t.dx},${t.dy},${t.dz},0,0,0,0`;
}

function ellipsoidClause(crs: CoordinateSettings): string {
  if (crs.datumFamily !== "adindan") return "+datum=WGS84";
  return (
    `+a=${CLARKE_1880_RGS_A} +rf=${CLARKE_1880_RGS_RF} ` +
    towgs84Clause(crs.transformationId)
  );
}

/**
 * Source CRS proj4 — mirrors phone/PC `CoordinateTransformationService.buildSourceProj4`.
 * Adindan always includes Clarke 1880 (RGS) + the selected geocentric shift.
 */
export function buildSourceProj4(crs: CoordinateSettings): string {
  const ellipsoid = ellipsoidClause(crs);
  if (isGeographic(crs)) {
    return `+proj=longlat ${ellipsoid} +no_defs`;
  }
  const zone = crs.utmZone && crs.utmZone >= 1 && crs.utmZone <= 60 ? crs.utmZone : 37;
  const southNorthing = crs.hemisphere === "S" ? 10_000_000 : 0;
  const meridian = centralMeridianDegrees(zone);
  return (
    `+proj=tmerc +lat_0=0 +lon_0=${meridian} +k=0.9996 ` +
    `+x_0=500000 +y_0=${southNorthing} ${ellipsoid} +units=m +no_defs`
  );
}

/** Transform entered points to WGS 84 lon/lat for export/map (PC table columns). */
export function toWgs84Vertices(
  points: PlotPoint[],
  crs: CoordinateSettings,
): GeoVertex[] {
  const source = buildSourceProj4(crs);
  // Register a unique name so repeated calls with different Adindan shifts stay correct.
  const srcName = `LP-SRC-${crs.datumFamily}-${crs.projection}-${crs.utmZone ?? 0}-${crs.hemisphere ?? "N"}-${crs.transformationId ?? "none"}`;
  try {
    proj4.defs(srcName, source);
  } catch {
    /* already defined with same string is fine */
  }

  const metric = pointsToMeters(points, crs);
  return metric.map((p, i) => {
    const entered = points[i] ?? p;
    try {
      const [lon, lat] = proj4(srcName, "EPSG:4326", [p.x, p.y]);
      return {
        name: p.name,
        enteredX: entered.x,
        enteredY: entered.y,
        longitude: lon,
        latitude: lat,
      };
    } catch {
      return {
        name: p.name,
        enteredX: p.x,
        enteredY: p.y,
        longitude: NaN,
        latitude: NaN,
      };
    }
  });
}

/** Convert WGS 84 map clicks into the plot's stored coordinate system. */
export function fromWgs84Points(
  vertices: { name?: string; lat: number; lng: number }[],
  crs: CoordinateSettings,
): PlotPoint[] {
  const source = buildSourceProj4(crs);
  const srcName = `LP-SRC-${crs.datumFamily}-${crs.projection}-${crs.utmZone ?? 0}-${crs.hemisphere ?? "N"}-${crs.transformationId ?? "none"}`;
  try {
    proj4.defs(srcName, source);
  } catch {
    /* already defined */
  }
  return vertices.map((v, i) => {
    const name = v.name?.trim() || `P${i + 1}`;
    try {
      if (isGeographic(crs) && crs.datumFamily === "wgs84") {
        return { id: `wgs-${i}-${name}`, name, x: v.lng, y: v.lat };
      }
      const [x, y] = proj4("EPSG:4326", srcName, [v.lng, v.lat]);
      return {
        id: `src-${i}-${name}`,
        name,
        x: metersToEntered(x, crs),
        y: metersToEntered(y, crs),
      };
    } catch {
      return { id: `src-${i}-${name}`, name, x: NaN, y: NaN };
    }
  });
}

export function sourceDescription(crs: CoordinateSettings): string {
  return describeCrs(crs);
}

/**
 * Points for Leaflet: always lon/lat (x=longitude, y=latitude).
 * Projected CRS entries are transformed the same way as phone/PC map display.
 */
export function pointsForMap(
  points: PlotPoint[],
  crs: CoordinateSettings,
): PlotPoint[] {
  return toWgs84Vertices(points, crs)
    .filter(
      (v) =>
        Number.isFinite(v.longitude) &&
        Number.isFinite(v.latitude) &&
        Math.abs(v.latitude) <= 90 &&
        Math.abs(v.longitude) <= 180,
    )
    .map((v, i) => ({
      id: points[i]?.id ?? `map-${i}`,
      name: v.name,
      x: v.longitude,
      y: v.latitude,
    }));
}
