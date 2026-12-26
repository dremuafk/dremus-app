/** Web CRS presets (aligned with PC/Android CrsCatalog / CountryCatalog). */

import countryBoxes from "./country_boxes.json";

export type ProjectionKind = "geographic" | "utm";
export type DatumFamily = "wgs84" | "adindan";
export type Hemisphere = "N" | "S";
export type LinearUnit = "meters" | "internationalFeet";

export type CoordinateSettings = {
  id: string;
  datumFamily: DatumFamily;
  projection: ProjectionKind;
  utmZone: number | null;
  hemisphere: Hemisphere | null;
  epsgCode: string;
  title: string;
  /** Adindan→WGS 84 shift id (`epsg-1103` Ethiopia, `epsg-1100` regional mean). */
  transformationId?: string | null;
  /** Entered unit for projected coordinates. Geographic always uses degrees. */
  linearUnit?: LinearUnit;
};

export type CountryRegion = {
  code: string;
  name: string;
  west: number;
  south: number;
  east: number;
  north: number;
};

type CountryBoxFile = Record<string, [string, [number, number, number, number]]>;

const EXTRA_COUNTRIES: CountryRegion[] = [
  { code: "SG", name: "Singapore", west: 103.6, south: 1.2, east: 104.1, north: 1.5 },
  { code: "MU", name: "Mauritius", west: 57.3, south: -20.5, east: 57.8, north: -19.9 },
  { code: "SC", name: "Seychelles", west: 46.2, south: -10.2, east: 56.3, north: -4.2 },
  { code: "MV", name: "Maldives", west: 72.6, south: -0.7, east: 73.8, north: 7.1 },
  { code: "CV", name: "Cabo Verde", west: -25.4, south: 14.8, east: -22.6, north: 17.2 },
];

function countriesFromBoxes(): CountryRegion[] {
  const list: CountryRegion[] = [];
  for (const [code, value] of Object.entries(
    countryBoxes as unknown as CountryBoxFile,
  )) {
    if (!value || value.length < 2) continue;
    const name = value[0];
    const box = value[1];
    if (typeof name !== "string" || !Array.isArray(box) || box.length < 4) continue;
    list.push({
      code,
      name,
      west: box[0],
      south: box[1],
      east: box[2],
      north: box[3],
    });
  }
  const seen = new Set(list.map((c) => c.code));
  for (const extra of EXTRA_COUNTRIES) {
    if (!seen.has(extra.code)) list.push(extra);
  }
  return list.sort((a, b) => a.name.localeCompare(b.name));
}

/** World country list matching the phone/PC CountryCatalog (~178). */
export const COUNTRIES: CountryRegion[] = countriesFromBoxes();

/** Approximate map center + zoom for a country (home map fallback). */
export function countryMapView(country: CountryRegion): {
  lat: number;
  lng: number;
  zoom: number;
} {
  const lat = (country.south + country.north) / 2;
  const lng = (country.west + country.east) / 2;
  const span = Math.max(
    Math.abs(country.north - country.south),
    Math.abs(country.east - country.west),
  );
  let zoom = 6;
  if (span > 40) zoom = 4;
  else if (span > 20) zoom = 5;
  else if (span > 10) zoom = 6;
  else if (span > 4) zoom = 7;
  else zoom = 8;
  return { lat, lng, zoom };
}

export function zoneOf(longitude: number): number {
  const zone = Math.floor((longitude + 180) / 6) + 1;
  return Math.min(60, Math.max(1, zone));
}

function wgsEpsg(zone: number, hemi: Hemisphere): string {
  const base = hemi === "N" ? 32600 : 32700;
  return `EPSG:${base + zone}`;
}

function adindanEpsg(zone: number): string {
  if (zone === 36) return "EPSG:20136";
  if (zone === 37) return "EPSG:20137";
  if (zone === 38) return "EPSG:20138";
  return `Adindan UTM ${zone}N`;
}

export function makeGeographic(
  datumFamily: DatumFamily,
  transformationId: string | null = datumFamily === "adindan" ? "epsg-1103" : null,
  linearUnit: LinearUnit = "meters",
): CoordinateSettings {
  if (datumFamily === "adindan") {
    const shift = transformationId ?? "epsg-1103";
    return {
      id: shift === "epsg-1103" ? "adindan-geo" : `adindan-geo-${shift}`,
      datumFamily: "adindan",
      projection: "geographic",
      utmZone: null,
      hemisphere: null,
      epsgCode: "EPSG:4201",
      title: "Adindan geographic",
      transformationId: shift,
      linearUnit,
    };
  }
  return {
    id: "wgs84-geo",
    datumFamily: "wgs84",
    projection: "geographic",
    utmZone: null,
    hemisphere: null,
    epsgCode: "EPSG:4326",
    title: "WGS 84 geographic",
    transformationId: null,
    linearUnit,
  };
}

export function makeUtm(
  datumFamily: DatumFamily,
  zone: number,
  hemisphere: Hemisphere,
  transformationId: string | null = datumFamily === "adindan" ? "epsg-1103" : null,
  linearUnit: LinearUnit = "meters",
): CoordinateSettings {
  if (datumFamily === "adindan") {
    const shift = transformationId ?? "epsg-1103";
    return {
      id:
        shift === "epsg-1103"
          ? `adindan-utm-${zone}n`
          : `adindan-utm-${zone}n-${shift}`,
      datumFamily: "adindan",
      projection: "utm",
      utmZone: zone,
      hemisphere: "N",
      epsgCode: adindanEpsg(zone),
      title: `Adindan / UTM zone ${zone}N`,
      transformationId: shift,
      linearUnit,
    };
  }
  const hemi = hemisphere;
  return {
    id: `wgs84-utm-${zone}${hemi.toLowerCase()}`,
    datumFamily: "wgs84",
    projection: "utm",
    utmZone: zone,
    hemisphere: hemi,
    epsgCode: wgsEpsg(zone, hemi),
    title: `WGS 84 / UTM zone ${zone}${hemi}`,
    transformationId: null,
    linearUnit,
  };
}

function zonesFor(country: CountryRegion): number[] {
  if (country.code === "US") {
    return Array.from({ length: 19 }, (_, i) => i + 1);
  }
  const span = country.east - country.west;
  const mid = (country.west + country.east) / 2;
  if (span >= 120 || span <= 0) return [zoneOf(mid)];
  const start = zoneOf(country.west + 0.01);
  const end = zoneOf(country.east - 0.01);
  if (end < start) return [zoneOf(mid)];
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

function hemispheresFor(country: CountryRegion): Hemisphere[] {
  if (country.north >= 0 && country.south <= 0) return ["N", "S"];
  if (country.south >= 0) return ["N"];
  return ["S"];
}

function hasAdindan(code: string): boolean {
  return code === "ET" || code === "ER" || code === "SD" || code === "SS";
}

/** Default Adindan shifts offered per country (phone CountryCatalog). */
export function adindanShiftsFor(code: string): string[] {
  switch (code) {
    case "ET":
      return ["epsg-1103", "epsg-1100"];
    case "ER":
    case "SD":
    case "SS":
      return ["epsg-1100"];
    default:
      return [];
  }
}

export function adindanAvailable(code: string): boolean {
  return hasAdindan(code);
}

export function countryContains(
  country: CountryRegion,
  lat: number,
  lng: number,
): boolean {
  return (
    lng >= country.west &&
    lng <= country.east &&
    lat >= country.south &&
    lat <= country.north
  );
}

/** Same option list shape the Settings screen uses on PC/phone. */
export function systemsForCountry(
  country: CountryRegion,
): CoordinateSettings[] {
  const options: CoordinateSettings[] = [makeGeographic("wgs84")];
  const zones = zonesFor(country);
  const hemispheres = hemispheresFor(country);
  for (const hemi of hemispheres) {
    for (const zone of zones) {
      options.push(makeUtm("wgs84", zone, hemi));
    }
  }
  const shifts = adindanShiftsFor(country.code);
  if (hasAdindan(country.code) && shifts.length) {
    for (const shift of shifts) {
      options.push(makeGeographic("adindan", shift));
      if (hemispheres.includes("N")) {
        for (const zone of zones) {
          options.push(makeUtm("adindan", zone, "N", shift));
        }
      }
    }
  }
  return options;
}

export function utmFromLngLat(
  lng: number,
  lat: number,
): CoordinateSettings {
  const zone = zoneOf(lng);
  const hemi: Hemisphere = lat >= 0 ? "N" : "S";
  return makeUtm("wgs84", zone, hemi);
}

/**
 * Detected UTM zone applied to the datum already in use.
 * GPS / map pick only changes zone and hemisphere; it does not switch Adindan vs WGS 84.
 */
export function utmZoneKeepingDatum(
  current: CoordinateSettings,
  lng: number,
  lat: number,
): CoordinateSettings {
  const zone = zoneOf(lng);
  const hemi: Hemisphere = lat >= 0 ? "N" : "S";
  const linearUnit = current.linearUnit ?? "meters";
  if (current.datumFamily === "adindan") {
    return makeUtm(
      "adindan",
      zone,
      "N",
      current.transformationId ?? "epsg-1103",
      linearUnit,
    );
  }
  return makeUtm("wgs84", zone, hemi, null, linearUnit);
}

export const CRS_PRESETS: CoordinateSettings[] = [
  makeUtm("adindan", 37, "N", "epsg-1103"),
  makeGeographic("wgs84"),
  makeUtm("wgs84", 36, "N"),
  makeUtm("wgs84", 37, "N"),
  makeUtm("wgs84", 38, "N"),
  makeGeographic("adindan"),
];

/** Phone/PC default: Adindan / UTM zone 37N / EPSG:1103. */
export const DEFAULT_CRS = makeUtm("adindan", 37, "N", "epsg-1103");

export const INTERNATIONAL_FOOT_METERS = 0.3048;

export function withLinearUnit(
  settings: CoordinateSettings,
  linearUnit: LinearUnit,
): CoordinateSettings {
  return { ...settings, linearUnit };
}

export function enteredToMeters(
  value: number,
  settings: CoordinateSettings,
): number {
  if (
    settings.projection === "utm" &&
    settings.linearUnit === "internationalFeet"
  ) {
    return value * INTERNATIONAL_FOOT_METERS;
  }
  return value;
}

export function metersToEntered(
  meters: number,
  settings: CoordinateSettings,
): number {
  if (
    settings.projection === "utm" &&
    settings.linearUnit === "internationalFeet"
  ) {
    return meters / INTERNATIONAL_FOOT_METERS;
  }
  return meters;
}

export function pointsToMeters<T extends { x: number; y: number }>(
  points: T[],
  settings: CoordinateSettings,
): T[] {
  if (
    settings.projection !== "utm" ||
    settings.linearUnit !== "internationalFeet"
  ) {
    return points;
  }
  return points.map((p) => ({
    ...p,
    x: p.x * INTERNATIONAL_FOOT_METERS,
    y: p.y * INTERNATIONAL_FOOT_METERS,
  }));
}

/** Same wording style as PC/Android `CrsCatalog.describe`. */
export function describeCrs(settings: CoordinateSettings): string {
  const unit =
    settings.projection === "utm" && settings.linearUnit === "internationalFeet"
      ? " · international feet"
      : "";
  if (settings.projection === "geographic") {
    return settings.datumFamily === "adindan"
      ? `Adindan geographic (${settings.epsgCode})`
      : `WGS 84 geographic (${settings.epsgCode})`;
  }
  const zone = settings.utmZone ?? "?";
  const hemi = settings.hemisphere ?? "N";
  if (settings.datumFamily === "adindan") {
    return `Adindan / UTM zone ${zone}${hemi} (${settings.epsgCode})${unit}`;
  }
  return `WGS 84 / UTM zone ${zone}${hemi} (${settings.epsgCode})${unit}`;
}

export function isGeographic(settings: CoordinateSettings): boolean {
  return settings.projection === "geographic";
}

export function axisLabels(settings: CoordinateSettings): {
  xLabel: string;
  yLabel: string;
} {
  if (isGeographic(settings)) {
    return { xLabel: "Longitude", yLabel: "Latitude" };
  }
  const unit =
    settings.linearUnit === "internationalFeet" ? "ft" : "m";
  return { xLabel: `Easting (${unit})`, yLabel: `Northing (${unit})` };
}

export function sameCrs(
  a: CoordinateSettings,
  b: CoordinateSettings,
): boolean {
  return (
    a.datumFamily === b.datumFamily &&
    a.projection === b.projection &&
    a.utmZone === b.utmZone &&
    a.hemisphere === b.hemisphere &&
    (a.transformationId ?? null) === (b.transformationId ?? null) &&
    (a.linearUnit ?? "meters") === (b.linearUnit ?? "meters")
  );
}
