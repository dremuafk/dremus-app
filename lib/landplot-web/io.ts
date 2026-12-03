import { unzipSync, zipSync, strToU8, strFromU8 } from "fflate";
import type { CoordinateSettings } from "./crs";
import {
  DEFAULT_CRS,
  describeCrs,
  isGeographic,
  makeGeographic,
  makeUtm,
} from "./crs";
import type { PlotPoint } from "./geometry";
import { sourceDescription, toWgs84Vertices } from "./transform";

/** Same machine-readable marker the PC/phone apps embed in CSV/Excel/KML. */
export const LANDPLOT_MARKER = "LandPlot:";

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function parseNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/,/g, "");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function escapeCsv(value: string) {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Export payload shape matching PC `PlotPackageService.toJson`. */
export type ExportPlot = {
  name: string;
  referenceNumber?: string;
  notes?: string;
  crs: CoordinateSettings;
  points: PlotPoint[];
  areaSquareMeters: number | null;
  perimeterMeters: number | null;
  fillColor?: string;
  strokeColor?: string;
};

export type ImportedRecord = {
  name: string;
  referenceNumber: string;
  notes: string;
  points: PlotPoint[];
  crs: CoordinateSettings | null;
  fillColor?: string;
  strokeColor?: string;
};

/** PC `CoordinateSettings.toJson` / `fromJson` fields. */
export function settingsToPackageJson(
  crs: CoordinateSettings,
): Record<string, unknown> {
  const hemi =
    crs.hemisphere === "S"
      ? "south"
      : crs.hemisphere === "N"
        ? "north"
        : "north";
  return {
    version: 1,
    datumFamily: crs.datumFamily === "adindan" ? "adindan" : "wgs84",
    projection: crs.projection === "utm" ? "utm" : "geographic",
    utmZone: crs.utmZone && crs.utmZone >= 1 && crs.utmZone <= 60 ? crs.utmZone : 37,
    hemisphere: hemi,
    transformationId:
      crs.datumFamily === "adindan" ? "epsg-1103" : null,
    linearUnit: "meters",
  };
}

export function settingsFromPackageJson(
  raw: unknown,
): CoordinateSettings | null {
  if (!raw || typeof raw !== "object") return null;
  const json = raw as Record<string, unknown>;
  if (json.version !== 1) return null;
  const datum =
    json.datumFamily === "adindan"
      ? "adindan"
      : json.datumFamily === "wgs84"
        ? "wgs84"
        : null;
  const projection =
    json.projection === "utm"
      ? "utm"
      : json.projection === "geographic"
        ? "geographic"
        : null;
  if (!datum || !projection) return null;
  const zone =
    typeof json.utmZone === "number" && json.utmZone >= 1 && json.utmZone <= 60
      ? json.utmZone
      : 37;
  const hemi =
    json.hemisphere === "south" || json.hemisphere === "S" ? "S" : "N";
  if (projection === "geographic") return makeGeographic(datum);
  return makeUtm(datum, zone, hemi);
}

export function plotPackageJson(plot: ExportPlot): Record<string, unknown> {
  return {
    name: plot.name,
    referenceNumber: plot.referenceNumber ?? "",
    notes: plot.notes ?? "",
    settings: settingsToPackageJson(plot.crs),
    points: plot.points.map((p) => ({ name: p.name, x: p.x, y: p.y })),
    fillColor: plot.fillColor ?? 0x661f4e5f,
    strokeColor: plot.strokeColor ?? 0xff1f4e5f,
  };
}

function markerLine(plot: ExportPlot): string {
  return `${LANDPLOT_MARKER} ${JSON.stringify(plotPackageJson(plot))}`;
}

function recordFromPackage(
  decoded: Record<string, unknown>,
): ImportedRecord | null {
  const points: PlotPoint[] = [];
  const rawPoints = decoded.points;
  if (Array.isArray(rawPoints)) {
    for (const item of rawPoints) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      if (typeof row.x !== "number" || typeof row.y !== "number") continue;
      const name =
        typeof row.name === "string" && row.name.trim()
          ? row.name.trim()
          : `P${points.length + 1}`;
      points.push({ id: uid(), name, x: row.x, y: row.y });
    }
  }
  if (!points.length) return null;
  return {
    name: typeof decoded.name === "string" ? decoded.name : "",
    referenceNumber:
      typeof decoded.referenceNumber === "string"
        ? decoded.referenceNumber
        : "",
    notes: typeof decoded.notes === "string" ? decoded.notes : "",
    points,
    crs: settingsFromPackageJson(decoded.settings),
  };
}

/** PC `TableExportService.csv` — comment header + LandPlot marker + 5 columns. */
export function plotToCsv(plot: ExportPlot): string {
  const src = sourceDescription(plot.crs);
  const verts = toWgs84Vertices(plot.points, plot.crs);
  const lines = [
    `# ${plot.name}`,
    `# Source: ${src}`,
    `# Output: WGS 84 geographic, EPSG:4326`,
    `# Area square meters: ${plot.areaSquareMeters ?? ""}`,
    `# Perimeter meters: ${plot.perimeterMeters ?? ""}`,
    `# Notes: ${(plot.notes ?? "").replace(/\n/g, " ")}`,
    `# Reference: ${plot.referenceNumber ?? ""}`,
    `# ${markerLine(plot)}`,
    `Point,Easting,Northing,Latitude,Longitude`,
    ...verts.map(
      (v) =>
        `${escapeCsv(v.name)},${v.enteredX},${v.enteredY},${
          Number.isFinite(v.latitude) ? v.latitude : ""
        },${Number.isFinite(v.longitude) ? v.longitude : ""}`,
    ),
  ];
  return lines.join("\n");
}

/** Several plots in one CSV (PC `csvMany`). */
export function plotsToCsv(plots: ExportPlot[]): string {
  return plots.map(plotToCsv).join("\n");
}

/** PC `KmlExportService.build` — WGS 84 geometry + ExtendedData landplot JSON. */
export function plotToKml(plot: ExportPlot): string {
  const verts = toWgs84Vertices(plot.points, plot.crs).filter(
    (v) => Number.isFinite(v.latitude) && Number.isFinite(v.longitude),
  );
  if (!verts.length) {
    throw new Error("A KML file needs at least one geographic point.");
  }
  const src = sourceDescription(plot.crs);
  const meta: string[] = [
    escapeXml(src),
    "Output: WGS 84 geographic, EPSG:4326.",
  ];
  if (plot.points.length >= 3) {
    meta.push(
      `Area ${plot.areaSquareMeters ?? "—"} m2. Perimeter ${
        plot.perimeterMeters ?? "—"
      } m.`,
    );
  } else {
    meta.push(
      "Fewer than 3 corners, so no area is written. The geometry is the transformed location.",
    );
  }
  if (plot.referenceNumber) {
    meta.push(`Reference ${escapeXml(plot.referenceNumber)}.`);
  }
  if (plot.notes) meta.push(escapeXml(plot.notes));
  meta.push(`Coordinate system: ${escapeXml(src)}.`);
  meta.push(
    "Original easting and northing are listed below. Coordinates are longitude, latitude, altitude.",
  );
  for (const v of verts) {
    meta.push(
      `${escapeXml(v.name)}: easting ${v.enteredX}, northing ${v.enteredY}`,
    );
  }

  const coordList = (list: typeof verts) =>
    list
      .map(
        (v) =>
          `${v.longitude.toFixed(8)},${v.latitude.toFixed(8)},0`,
      )
      .join(" ");

  let geometry: string;
  if (verts.length === 1) {
    geometry = `<Point><coordinates>${coordList(verts)}</coordinates></Point>`;
  } else if (verts.length === 2) {
    geometry = `<LineString><tessellate>1</tessellate><coordinates>${coordList(
      verts,
    )}</coordinates></LineString>`;
  } else {
    const ring = [...verts, verts[0]];
    geometry = `<Polygon>
        <extrude>0</extrude>
        <altitudeMode>clampToGround</altitudeMode>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>${coordList(ring)}</coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>`;
  }

  const packageJson = JSON.stringify(plotPackageJson(plot));

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${escapeXml(plot.name)}</name>
    <description>${meta.join("\n")}</description>
    <Style id="plotStyle">
      <LineStyle><color>ff5f4e1f</color><width>3</width></LineStyle>
      <PolyStyle><color>405f4e1f</color></PolyStyle>
    </Style>
    <Placemark>
      <name>${escapeXml(plot.name)}</name>
      <description>${meta.join("\n")}</description>
      <ExtendedData>
        <Data name="landplot">
          <value>${escapeXml(packageJson)}</value>
        </Data>
      </ExtendedData>
      <styleUrl>#plotStyle</styleUrl>
      ${geometry}
    </Placemark>
  </Document>
</kml>
`;
}

/** PC KMZ = zip with doc.kml (and optional images/). */
export function plotToKmz(plot: ExportPlot): Uint8Array {
  const kml = plotToKml(plot);
  return zipSync({
    "doc.kml": strToU8(kml),
  });
}

export function plotsPackageZip(plots: ExportPlot[]): Uint8Array {
  const records = plots.map((p) => plotPackageJson(p));
  const payload = JSON.stringify({ plots: records });
  return zipSync({
    "plots.json": strToU8(payload),
  });
}

export function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadBytes(
  filename: string,
  bytes: Uint8Array,
  mime: string,
) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function splitRow(line: string): string[] {
  if (line.includes("\t")) return line.split("\t").map((c) => c.trim());
  if (line.includes(";")) return line.split(";").map((c) => c.trim());
  if (line.includes(",")) {
    return line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
  }
  return line.split(/\s+/).map((c) => c.trim());
}

function looksLikeHeader(cells: string[]): boolean {
  const joined = cells.join(" ").toLowerCase();
  return (
    /lat|lon|long|east|north|name|x\b|y\b|point/.test(joined) &&
    cells.filter((c) => parseNumber(c) != null).length < 2
  );
}

/** Parse LandPlot: JSON blocks from CSV/text (PC package marker). */
export function parseLandPlotMarkers(text: string): ImportedRecord[] {
  const records: ImportedRecord[] = [];
  for (const line of text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n")) {
    const index = line.indexOf(LANDPLOT_MARKER);
    if (index < 0) continue;
    const raw = line.slice(index + LANDPLOT_MARKER.length).trim();
    try {
      const decoded = JSON.parse(raw) as Record<string, unknown>;
      const rec = recordFromPackage(decoded);
      if (rec) records.push(rec);
    } catch {
      /* skip */
    }
  }
  return records;
}

/** Parse PC CSV table (Point,Easting,Northing,Latitude,Longitude) or generic coords. */
export function parseCoordinateText(input: string): {
  points: PlotPoint[];
  errors: string[];
  warnings: string[];
  records: ImportedRecord[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];
  const records = parseLandPlotMarkers(input);
  if (records.length) {
    return {
      points: records[0].points,
      errors,
      warnings: [
        "Imported LandPlot package details from the file.",
        ...warnings,
      ],
      records,
    };
  }

  const points: PlotPoint[] = [];
  const lines = input
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));

  if (!lines.length) {
    return {
      points: [],
      errors: ["Paste or upload some coordinates first."],
      warnings,
      records: [],
    };
  }

  let start = 0;
  const firstCells = splitRow(lines[0]);
  let eastIdx = -1;
  let northIdx = -1;
  let latIdx = -1;
  let lonIdx = -1;
  let nameIdx = -1;

  if (looksLikeHeader(firstCells)) {
    warnings.push("First row treated as a header.");
    start = 1;
    firstCells.forEach((c, i) => {
      const k = c.toLowerCase();
      if (/^point$|^name$/.test(k)) nameIdx = i;
      if (/east/.test(k)) eastIdx = i;
      if (/north/.test(k)) northIdx = i;
      if (/^lat/.test(k)) latIdx = i;
      if (/lon|long/.test(k)) lonIdx = i;
    });
  }

  for (let i = start; i < lines.length; i++) {
    const cells = splitRow(lines[i]);
    // Prefer original Easting/Northing when present (PC export).
    if (eastIdx >= 0 && northIdx >= 0) {
      const x = parseNumber(cells[eastIdx] ?? "");
      const y = parseNumber(cells[northIdx] ?? "");
      if (x == null || y == null) continue;
      const name =
        (nameIdx >= 0 ? cells[nameIdx] : "") ||
        cells.find((c, idx) => idx !== eastIdx && idx !== northIdx && /[A-Za-z]/.test(c)) ||
        `P${points.length + 1}`;
      points.push({ id: uid(), name, x, y });
      continue;
    }
    if (lonIdx >= 0 && latIdx >= 0) {
      const x = parseNumber(cells[lonIdx] ?? "");
      const y = parseNumber(cells[latIdx] ?? "");
      if (x == null || y == null) continue;
      const name =
        (nameIdx >= 0 ? cells[nameIdx] : "") || `P${points.length + 1}`;
      points.push({ id: uid(), name, x, y });
      continue;
    }
    const nums = cells
      .map((c, idx) => ({ idx, n: parseNumber(c) }))
      .filter((c) => c.n != null) as { idx: number; n: number }[];
    if (nums.length < 2) {
      warnings.push(`Skipped line (need two numbers): ${lines[i]}`);
      continue;
    }
    const x = nums[nums.length - 2].n;
    const y = nums[nums.length - 1].n;
    const nameCell = cells.find((c, idx) => {
      if (nums.some((n) => n.idx === idx)) return false;
      return /[A-Za-z]/.test(c);
    });
    points.push({
      id: uid(),
      name: nameCell || `P${points.length + 1}`,
      x,
      y,
    });
  }

  if (!points.length) {
    errors.push("No coordinate rows could be read.");
  }

  return { points, errors, warnings, records: [] };
}

/** Import KML: prefer ExtendedData landplot JSON; else <coordinates>. */
export function parseKmlCoordinates(input: string): {
  points: PlotPoint[];
  errors: string[];
  warnings: string[];
  records: ImportedRecord[];
} {
  const warnings: string[] = [];
  const errors: string[] = [];
  const records: ImportedRecord[] = [];

  const dataBlocks = [
    ...input.matchAll(
      /<Data[^>]*name=["']landplot["'][^>]*>[\s\S]*?<value>([\s\S]*?)<\/value>/gi,
    ),
  ];
  for (const m of dataBlocks) {
    const raw = m[1]
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&")
      .trim();
    try {
      const decoded = JSON.parse(raw) as Record<string, unknown>;
      const rec = recordFromPackage(decoded);
      if (rec) records.push(rec);
    } catch {
      /* skip */
    }
  }
  if (records.length) {
    return {
      points: records[0].points,
      errors,
      warnings: ["Imported LandPlot details from KML ExtendedData."],
      records,
    };
  }

  const match = input.match(/<coordinates[^>]*>([\s\S]*?)<\/coordinates>/i);
  if (!match) {
    return {
      points: [],
      errors: ["No <coordinates> block found in that KML."],
      warnings,
      records: [],
    };
  }
  const triples = match[1]
    .trim()
    .split(/[\s\n]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const points: PlotPoint[] = [];
  for (const triple of triples) {
    const [lonS, latS] = triple.split(",");
    const lon = parseNumber(lonS ?? "");
    const lat = parseNumber(latS ?? "");
    if (lon == null || lat == null) continue;
    points.push({
      id: uid(),
      name: `P${points.length + 1}`,
      x: lon,
      y: lat,
    });
  }
  if (
    points.length >= 2 &&
    Math.abs(points[0].x - points[points.length - 1].x) < 1e-9 &&
    Math.abs(points[0].y - points[points.length - 1].y) < 1e-9
  ) {
    points.pop();
    warnings.push("Closing vertex repeated the first point and was removed.");
  }
  if (!points.length) {
    errors.push("KML coordinates could not be read.");
  }
  return { points, errors, warnings, records: [] };
}

/** Read KMZ (zipped KML) like PC CoordinateFileReader.readKmz. */
export function parseKmzBytes(bytes: Uint8Array): {
  points: PlotPoint[];
  errors: string[];
  warnings: string[];
  records: ImportedRecord[];
} {
  try {
    const files = unzipSync(bytes);
    const names = Object.keys(files).sort((a, b) => {
      const aDoc = a.toLowerCase().endsWith("doc.kml") ? 0 : 1;
      const bDoc = b.toLowerCase().endsWith("doc.kml") ? 0 : 1;
      return aDoc - bDoc;
    });
    for (const name of names) {
      if (!name.toLowerCase().endsWith(".kml")) continue;
      const text = strFromU8(files[name]);
      const parsed = parseKmlCoordinates(text);
      if (parsed.points.length || parsed.records.length) return parsed;
    }
    return {
      points: [],
      errors: ["This KMZ file does not contain coordinates."],
      warnings: [],
      records: [],
    };
  } catch {
    return {
      points: [],
      errors: ["This KMZ file could not be opened."],
      warnings: [],
      records: [],
    };
  }
}

/** Read plots.json package zip (PC Import saved plots). */
export function parsePackageZip(bytes: Uint8Array): ImportedRecord[] {
  try {
    const files = unzipSync(bytes);
    const entry =
      files["plots.json"] ||
      files[Object.keys(files).find((k) => k.endsWith("plots.json")) ?? ""];
    if (!entry) return [];
    const decoded = JSON.parse(strFromU8(entry)) as {
      plots?: Record<string, unknown>[];
    };
    const list = Array.isArray(decoded.plots) ? decoded.plots : [];
    const out: ImportedRecord[] = [];
    for (const item of list) {
      const rec = recordFromPackage(item);
      if (rec) out.push(rec);
    }
    return out;
  } catch {
    return [];
  }
}

/** @deprecated Prefer plotToCsv — kept name for older call sites. */
export function pointsToCsv(
  points: PlotPoint[],
  mode: "wgs84" | "meters",
  meta?: Partial<ExportPlot> & { crs?: CoordinateSettings },
): string {
  const crs =
    meta?.crs ??
    (mode === "wgs84" ? DEFAULT_CRS : makeUtm("wgs84", 37, "N"));
  return plotToCsv({
    name: meta?.name ?? "plot",
    referenceNumber: meta?.referenceNumber,
    notes: meta?.notes,
    crs,
    points,
    areaSquareMeters: meta?.areaSquareMeters ?? null,
    perimeterMeters: meta?.perimeterMeters ?? null,
  });
}

/** @deprecated Prefer plotToKml. */
export function pointsToKml(
  name: string,
  points: PlotPoint[],
  mode: "wgs84" | "meters",
  crs?: CoordinateSettings,
): string {
  return plotToKml({
    name,
    crs: crs ?? (mode === "wgs84" ? DEFAULT_CRS : makeUtm("wgs84", 37, "N")),
    points,
    areaSquareMeters: null,
    perimeterMeters: null,
  });
}

export function describeExportCrs(crs: CoordinateSettings): string {
  return describeCrs(crs);
}

export function isGeoCrs(crs: CoordinateSettings): boolean {
  return isGeographic(crs);
}
