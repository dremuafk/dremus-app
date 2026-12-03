/** Web CRS presets (aligned with PC/Android CrsCatalog / CountryCatalog). */

export type ProjectionKind = "geographic" | "utm";
export type DatumFamily = "wgs84" | "adindan";
export type Hemisphere = "N" | "S";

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
};

export type CountryRegion = {
  code: string;
  name: string;
  west: number;
  south: number;
  east: number;
  north: number;
};

/** Focused country list matching the apps’ East Africa + common picks. */
export const COUNTRIES: CountryRegion[] = [
  { code: "ET", name: "Ethiopia", west: 33.0, south: 3.4, east: 47.99, north: 14.89 },
  { code: "ER", name: "Eritrea", west: 36.4, south: 12.4, east: 43.2, north: 18.0 },
  { code: "SD", name: "Sudan", west: 21.8, south: 8.7, east: 38.6, north: 22.2 },
  { code: "SS", name: "South Sudan", west: 24.1, south: 3.5, east: 35.9, north: 12.2 },
  { code: "KE", name: "Kenya", west: 33.9, south: -4.7, east: 41.9, north: 5.0 },
  { code: "UG", name: "Uganda", west: 29.6, south: -1.5, east: 35.0, north: 4.2 },
  { code: "TZ", name: "Tanzania", west: 29.3, south: -11.7, east: 40.4, north: -1.0 },
  { code: "SO", name: "Somalia", west: 41.0, south: -1.7, east: 51.4, north: 12.0 },
  { code: "DJ", name: "Djibouti", west: 41.8, south: 10.9, east: 43.4, north: 12.7 },
  { code: "US", name: "United States", west: -125.0, south: 24.5, east: -66.9, north: 49.4 },
  { code: "GB", name: "United Kingdom", west: -8.6, south: 49.9, east: 1.8, north: 60.9 },
].sort((a, b) => a.name.localeCompare(b.name));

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

function zoneOf(longitude: number): number {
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
  };
}

export function makeUtm(
  datumFamily: DatumFamily,
  zone: number,
  hemisphere: Hemisphere,
  transformationId: string | null = datumFamily === "adindan" ? "epsg-1103" : null,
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
function adindanShiftsFor(code: string): string[] {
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

export const CRS_PRESETS: CoordinateSettings[] = [
  makeGeographic("wgs84"),
  makeUtm("wgs84", 36, "N"),
  makeUtm("wgs84", 37, "N"),
  makeUtm("wgs84", 38, "N"),
  makeUtm("adindan", 37, "N"),
  makeGeographic("adindan"),
];

export const DEFAULT_CRS =
  CRS_PRESETS.find((p) => p.id === "wgs84-geo") ?? CRS_PRESETS[0];

/** Same wording style as PC/Android `CrsCatalog.describe`. */
export function describeCrs(settings: CoordinateSettings): string {
  if (settings.projection === "geographic") {
    return settings.datumFamily === "adindan"
      ? `Adindan geographic (${settings.epsgCode})`
      : `WGS 84 geographic (${settings.epsgCode})`;
  }
  const zone = settings.utmZone ?? "?";
  const hemi = settings.hemisphere ?? "N";
  if (settings.datumFamily === "adindan") {
    return `Adindan / UTM zone ${zone}${hemi} (${settings.epsgCode})`;
  }
  return `WGS 84 / UTM zone ${zone}${hemi} (${settings.epsgCode})`;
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
  return { xLabel: "Easting", yLabel: "Northing" };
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
    (a.transformationId ?? null) === (b.transformationId ?? null)
  );
}
