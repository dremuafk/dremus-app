import proj4 from "proj4";
import type { CoordinateSettings } from "./crs";
import { describeCrs, isGeographic } from "./crs";
import type { PlotPoint } from "./geometry";

export type GeoVertex = {
  name: string;
  enteredX: number;
  enteredY: number;
  longitude: number;
  latitude: number;
};

function utmProj(zone: number, hemi: "N" | "S"): string {
  const south = hemi === "S";
  // WGS 84 / UTM (Adindan uses same projection params for web export geometry).
  return `+proj=utm +zone=${zone}${south ? " +south" : ""} +datum=WGS84 +units=m +no_defs`;
}

/** Transform entered points to WGS 84 lon/lat for export/map (PC table columns). */
export function toWgs84Vertices(
  points: PlotPoint[],
  crs: CoordinateSettings,
): GeoVertex[] {
  if (isGeographic(crs)) {
    return points.map((p) => ({
      name: p.name,
      enteredX: p.x,
      enteredY: p.y,
      longitude: p.x,
      latitude: p.y,
    }));
  }
  const zone = crs.utmZone ?? 37;
  const hemi = crs.hemisphere ?? "N";
  const from = utmProj(zone, hemi);
  const to = "EPSG:4326";
  return points.map((p) => {
    try {
      const [lon, lat] = proj4(from, to, [p.x, p.y]);
      return {
        name: p.name,
        enteredX: p.x,
        enteredY: p.y,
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
