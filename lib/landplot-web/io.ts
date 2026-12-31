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
  let text = raw.trim().replace(/\s+/g, "").replace(/"/g, "");
  if (!text) return null;
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)) {
    text = text.replace(/,/g, "");
  } else if (/^-?\d+,\d+$/.test(text)) {
    text = text.replace(",", ".");
  } else {
    text = text.replace(/,/g, "");
  }
  const n = Number(text);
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
  /** ARGB int (Flutter) or CSS hex string. */
  fillColor?: number | string;
  strokeColor?: number | string;
  pictures?: string[];
};

export type ImportedRecord = {
  name: string;
  referenceNumber: string;
  notes: string;
  points: PlotPoint[];
  crs: CoordinateSettings | null;
  fillColor?: number | string;
  strokeColor?: number | string;
  pictures?: string[];
};

export type ExportFileKind = "csv" | "kml" | "kmz" | "xlsx";

/** Rebuild LandPlot marker text so applyImport can load one or many records. */
export function importedRecordsToMarkerText(records: ImportedRecord[]): string {
  return records
    .map((r) => {
      const payload: Record<string, unknown> = {
        name: r.name,
        referenceNumber: r.referenceNumber,
        notes: r.notes,
        points: r.points.map((p) => ({ name: p.name, x: p.x, y: p.y })),
        fillColor: r.fillColor ?? 0x661f4e5f,
        strokeColor: r.strokeColor ?? 0xff1f4e5f,
      };
      if (r.crs) {
        payload.settings = settingsToPackageJson(r.crs);
      }
      return `# ${LANDPLOT_MARKER} ${JSON.stringify(payload)}`;
    })
    .join("\n");
}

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
      crs.datumFamily === "adindan"
        ? crs.transformationId === "epsg-1100"
          ? "epsg-1100"
          : "epsg-1103"
        : null,
    linearUnit:
      crs.linearUnit === "internationalFeet" ? "internationalFeet" : "meters",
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
  const shift =
    typeof json.transformationId === "string" ? json.transformationId : null;
  const linearUnit =
    json.linearUnit === "internationalFeet" ? "internationalFeet" : "meters";
  if (projection === "geographic") {
    return {
      ...makeGeographic(
        datum,
        datum === "adindan" ? shift ?? "epsg-1103" : null,
      ),
      linearUnit,
    };
  }
  return {
    ...makeUtm(
      datum,
      zone,
      hemi,
      datum === "adindan" ? shift ?? "epsg-1103" : null,
    ),
    linearUnit,
  };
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
    fillColor:
      typeof decoded.fillColor === "number" ||
      typeof decoded.fillColor === "string"
        ? decoded.fillColor
        : undefined,
    strokeColor:
      typeof decoded.strokeColor === "number" ||
      typeof decoded.strokeColor === "string"
        ? decoded.strokeColor
        : undefined,
    pictures: Array.isArray(decoded.pictures)
      ? decoded.pictures.filter((p): p is string => typeof p === "string")
      : undefined,
  };
}

function dataUrlToBytes(dataUrl: string): Uint8Array | null {
  const match = /^data:([^;,]+)?(?:;charset=[^;,]+)?;base64,(.+)$/i.exec(
    dataUrl.trim(),
  );
  if (!match) return null;
  try {
    const binary = atob(match[2]);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function bytesToDataUrl(bytes: Uint8Array, mime = "image/jpeg"): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return `data:${mime};base64,${btoa(binary)}`;
}

function mimeForImageName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

function safeImageStem(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 40) || "plot";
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

function loadXlsx(): typeof import("xlsx") {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("xlsx") as typeof import("xlsx");
}

function sheetRowsForPlot(plot: ExportPlot): (string | number)[][] {
  const src = sourceDescription(plot.crs);
  const verts = toWgs84Vertices(plot.points, plot.crs);
  return [
    [plot.name],
    [`Source: ${src}`],
    ["Output: WGS 84 geographic, EPSG:4326"],
    [`Area m2: ${plot.areaSquareMeters ?? ""}`],
    [`Perimeter m: ${plot.perimeterMeters ?? ""}`],
    [`Notes: ${(plot.notes ?? "").replace(/\n/g, " ")}`],
    [`Reference: ${plot.referenceNumber ?? ""}`],
    [markerLine(plot)],
    ["Point", "Easting", "Northing", "Latitude", "Longitude"],
    ...verts.map((v) => [
      v.name,
      v.enteredX,
      v.enteredY,
      Number.isFinite(v.latitude) ? v.latitude : "",
      Number.isFinite(v.longitude) ? v.longitude : "",
    ]),
  ];
}

/** PC/phone `TableExportService.xlsx` — sheet name "Coordinates", metadata + marker + 5 columns. */
export function plotToXlsx(plot: ExportPlot): Uint8Array {
  const XLSX = loadXlsx();
  const ws = XLSX.utils.aoa_to_sheet(sheetRowsForPlot(plot));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Coordinates");
  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as number[];
  return new Uint8Array(out);
}

/** Multi-sheet workbook like PC `xlsxMany`. */
export function plotsToXlsx(plots: ExportPlot[]): Uint8Array {
  const XLSX = loadXlsx();
  const wb = XLSX.utils.book_new();
  const used = new Set<string>();
  plots.forEach((plot, index) => {
    let name = (plot.name || `Plot ${index + 1}`)
      .replace(/[:\\/?*[\]]/g, " ")
      .trim()
      .slice(0, 31);
    if (!name) name = `Plot ${index + 1}`;
    let candidate = name;
    let suffix = 2;
    while (used.has(candidate)) {
      const tail = ` ${suffix}`;
      candidate = `${name.slice(0, Math.max(1, 31 - tail.length))}${tail}`;
      suffix++;
    }
    used.add(candidate);
    const ws = XLSX.utils.aoa_to_sheet(sheetRowsForPlot(plot));
    XLSX.utils.book_append_sheet(wb, ws, candidate);
  });
  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as number[];
  return new Uint8Array(out);
}

/** Multi-plot KML document (PC `buildMany`). */
export function plotsToKml(plots: ExportPlot[]): string {
  if (!plots.length) throw new Error("Choose at least one plot to export.");
  const placemarks = plots
    .map((plot) => {
      const single = plotToKml(plot);
      const match = single.match(/<Placemark>[\s\S]*?<\/Placemark>/);
      return match ? match[0] : "";
    })
    .filter(Boolean)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Plots</name>
    <Style id="plotStyle">
      <LineStyle><color>ff5f4e1f</color><width>3</width></LineStyle>
      <PolyStyle><color>405f4e1f</color></PolyStyle>
    </Style>
${placemarks}
  </Document>
</kml>
`;
}

export function plotsToKmz(plots: ExportPlot[]): Uint8Array {
  return zipSync({
    "doc.kml": strToU8(plotsToKml(plots)),
  });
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
  const files: Record<string, Uint8Array> = {};
  const records = plots.map((plot, plotIndex) => {
    const json = plotPackageJson(plot);
    const names: string[] = [];
    const pictures = plot.pictures ?? [];
    pictures.forEach((src, index) => {
      const bytes = dataUrlToBytes(src);
      if (!bytes?.length) return;
      const imageName = `images/${safeImageStem(plot.name)}-${plotIndex + 1}-${index + 1}.jpg`;
      files[imageName] = bytes;
      names.push(imageName);
    });
    if (names.length) {
      json.image = names[0];
      json.images = names;
    }
    return json;
  });
  files["plots.json"] = strToU8(JSON.stringify({ plots: records }));
  return zipSync(files);
}

async function triggerAnchorDownload(blob: Blob, filename: string) {
  const file = new File([blob], filename, {
    type: blob.type || "application/octet-stream",
  });
  const nav = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
    share?: (data: ShareData) => Promise<void>;
  };
  if (typeof nav.share === "function" && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: filename });
      return;
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Prefer the Settings export folder; fall back to the browser download bar. */
async function saveExportBlob(blob: Blob, filename: string) {
  try {
    const { saveBlobToDownloadFolder, supportsDirectoryPicker } = await import(
      "@/lib/landplot-web/download-folder"
    );
    const activation = (
      navigator as Navigator & { userActivation?: { isActive: boolean } }
    ).userActivation;
    if (supportsDirectoryPicker() && activation?.isActive !== false) {
      const result = await saveBlobToDownloadFolder(blob, filename);
      if (result.status === "saved" || result.status === "cancelled") {
        return result.status;
      }
      if (result.status === "denied") {
        return "denied" as const;
      }
    }
  } catch {
    /* fall through */
  }
  await triggerAnchorDownload(blob, filename);
  return "downloaded" as const;
}

export async function downloadText(
  filename: string,
  content: string,
  mime: string,
) {
  const blob = new Blob([content], { type: mime });
  return saveExportBlob(blob, filename);
}

export async function downloadBytes(
  filename: string,
  bytes: Uint8Array,
  mime: string,
) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mime });
  return saveExportBlob(blob, filename);
}

function splitRow(line: string): string[] {
  if (line.includes("\t")) return line.split("\t").map((c) => c.trim());
  if (line.includes("|")) {
    return line
      .split("|")
      .map((c) => c.trim())
      .filter((c) => c && !/^[-:]+$/.test(c));
  }
  if (line.includes(";")) return line.split(";").map((c) => c.trim());
  if (line.includes(",")) {
    // "542730,25 6715234,78" is a decimal comma, not a CSV break.
    if (/\d,\d/.test(line) && /\s/.test(line) && !/\s,|,\s/.test(line)) {
      return line.split(/\s+/).map((c) => c.trim());
    }
    return line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
  }
  return line.split(/\s+/).map((c) => c.trim());
}

function looksLikeHeader(cells: string[]): boolean {
  const joined = cells.join(" ").toLowerCase();
  // Require a name/point column AND a coordinate column (phone/PC Excel header).
  // Avoid matching metadata like "Datum: ... dX -165 m".
  const hasPoint = /\bpoint\b|\bname\b/.test(joined);
  const hasCoord =
    /\beasting\b|\bnorthing\b|\blatitude\b|\blongitude\b|\blon\b|\blat\b/.test(
      joined,
    ) ||
    (/\bx\b/.test(joined) && /\by\b/.test(joined));
  return (
    hasPoint &&
    hasCoord &&
    cells.filter((c) => parseNumber(c) != null).length < 2
  );
}

/** Parse coordinate rows already split into cells (Excel sheets). */
export function parseSheetRows(rows: string[][]): {
  points: PlotPoint[];
  errors: string[];
  warnings: string[];
  records: ImportedRecord[];
} {
  const text = rows.map((row) => row.join("\t")).join("\n");
  return parseCoordinateText(text);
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

  let eastIdx = -1;
  let northIdx = -1;
  let latIdx = -1;
  let lonIdx = -1;
  let nameIdx = -1;
  let start = 0;

  // Phone/PC Excel puts metadata above the header — find the header anywhere.
  for (let i = 0; i < lines.length; i++) {
    const cells = splitRow(lines[i]);
    if (!looksLikeHeader(cells)) continue;
    warnings.push("Header row found; metadata above it was skipped.");
    start = i + 1;
    cells.forEach((c, idx) => {
      const k = c.toLowerCase().replace(/[^a-z0-9]+/g, "");
      if (/^point$|^name$|^pt$|^id$/.test(k)) nameIdx = idx;
      if (k === "x" || /east/.test(k)) eastIdx = idx;
      if (k === "y" || /north/.test(k)) northIdx = idx;
      if (/^lat/.test(k)) latIdx = idx;
      if (/^lon|^long/.test(k)) lonIdx = idx;
    });
    break;
  }

  for (let i = start; i < lines.length; i++) {
    const cells = splitRow(lines[i]);
    if (looksLikeHeader(cells)) continue;
    // Prefer original Easting/Northing when present (PC/phone export).
    if (eastIdx >= 0 && northIdx >= 0) {
      const x = parseNumber(cells[eastIdx] ?? "");
      const y = parseNumber(cells[northIdx] ?? "");
      if (x == null || y == null) continue;
      const name =
        (nameIdx >= 0 ? String(cells[nameIdx] ?? "").trim() : "") ||
        cells.find(
          (c, idx) =>
            idx !== eastIdx &&
            idx !== northIdx &&
            idx !== latIdx &&
            idx !== lonIdx &&
            /[A-Za-z]/.test(c),
        ) ||
        `P${points.length + 1}`;
      points.push({ id: uid(), name, x, y });
      continue;
    }
    if (lonIdx >= 0 && latIdx >= 0) {
      const x = parseNumber(cells[lonIdx] ?? "");
      const y = parseNumber(cells[latIdx] ?? "");
      if (x == null || y == null) continue;
      const name =
        (nameIdx >= 0 ? String(cells[nameIdx] ?? "").trim() : "") ||
        `P${points.length + 1}`;
      points.push({ id: uid(), name, x, y });
      continue;
    }
    const nums = cells
      .map((c, idx) => ({ idx, n: parseNumber(c) }))
      .filter((c) => c.n != null) as { idx: number; n: number }[];
    if (nums.length < 2) {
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
      if (!rec) continue;
      const names = Array.isArray(item.images)
        ? item.images.filter((n): n is string => typeof n === "string")
        : typeof item.image === "string"
          ? [item.image]
          : [];
      const pictures: string[] = [];
      for (const name of names) {
        const bytes =
          files[name] ||
          files[Object.keys(files).find((k) => k.endsWith(name)) ?? ""];
        if (bytes?.length) pictures.push(bytesToDataUrl(bytes, mimeForImageName(name)));
      }
      if (pictures.length) rec.pictures = pictures;
      out.push(rec);
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * Read phone/PC Excel (.xlsx) workbooks.
 * Sheets match TableExportService: metadata rows (incl. LandPlot: JSON),
 * then Point,Easting,Northing,Latitude,Longitude.
 */
export function parseXlsxBytes(bytes: Uint8Array): {
  points: PlotPoint[];
  errors: string[];
  warnings: string[];
  records: ImportedRecord[];
} {
  if (
    bytes.length >= 4 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0
  ) {
    return {
      points: [],
      errors: [
        "This is an older .xls workbook. On the phone, export again as .xlsx, or Save as CSV.",
      ],
      warnings: [],
      records: [],
    };
  }

  let XLSX: typeof import("xlsx");
  let workbook: import("xlsx").WorkBook;
  try {
    // Sync import — Next bundles this for client use when Excel is chosen.
    XLSX = require("xlsx") as typeof import("xlsx");
    workbook = XLSX.read(bytes, { type: "array", cellDates: false });
  } catch (err) {
    return {
      points: [],
      errors: [
        err instanceof Error && /xls workbook/i.test(err.message)
          ? err.message
          : "This file is not a readable .xlsx workbook.",
      ],
      warnings: [],
      records: [],
    };
  }

  if (!workbook.SheetNames.length) {
    return {
      points: [],
      errors: ["The workbook has no worksheets."],
      warnings: [],
      records: [],
    };
  }

  const allRecords: ImportedRecord[] = [];
  const warnings: string[] = [];
  let firstPoints: PlotPoint[] = [];
  let lastErrors: string[] = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const rows = XLSX.utils.sheet_to_json<(string | number | null | undefined)[]>(
      sheet,
      {
        header: 1,
        raw: false,
        defval: "",
      },
    ) as (string | number)[][];

    const stringRows: string[][] = rows.map((row) => {
      // Keep a stable column count so tab joins don't collapse into space-split lines.
      const cells = row.map((cell) => String(cell ?? "").trim());
      while (cells.length < 5) cells.push("");
      return cells;
    });
    const text = stringRows.map((row) => row.join("\t")).join("\n");

    if (!text.trim()) continue;

    const parsed = parseCoordinateText(text);
    if (parsed.records.length) {
      allRecords.push(...parsed.records);
      if (!firstPoints.length) firstPoints = parsed.records[0].points;
      warnings.push(
        ...parsed.warnings.map((w) =>
          workbook.SheetNames.length > 1 ? `${sheetName}: ${w}` : w,
        ),
      );
      continue;
    }
    if (parsed.points.length) {
      if (!firstPoints.length) firstPoints = parsed.points;
      // Infer name / CRS from phone Excel metadata rows when LandPlot: is missing.
      const metaName =
        rows
          .map((r) => String(r[0] ?? "").trim())
          .find(
            (c) =>
              c &&
              !/^source:|^output:|^datum:|^area |^perimeter |^notes:|^reference:|^point$/i.test(
                c,
              ) &&
              !c.includes(LANDPLOT_MARKER),
          ) ?? "";
      const sourceLine =
        rows
          .map((r) => String(r[0] ?? "").trim())
          .find((c) => /^source:/i.test(c)) ?? "";
      let inferredCrs: CoordinateSettings | null = null;
      if (/adindan/i.test(sourceLine) && /utm/i.test(sourceLine)) {
        const zoneMatch = sourceLine.match(/zone\s+(\d+)/i);
        const zone = zoneMatch ? Number(zoneMatch[1]) : 37;
        inferredCrs = makeUtm("adindan", zone, /south|\bS\b/i.test(sourceLine) ? "S" : "N");
      } else if (/wgs\s*84/i.test(sourceLine) && /utm/i.test(sourceLine)) {
        const zoneMatch = sourceLine.match(/zone\s+(\d+)/i);
        const zone = zoneMatch ? Number(zoneMatch[1]) : 37;
        inferredCrs = makeUtm("wgs84", zone, /south|\bS\b/i.test(sourceLine) ? "S" : "N");
      } else if (/geographic|lat/i.test(sourceLine)) {
        inferredCrs = makeGeographic(
          /adindan/i.test(sourceLine) ? "adindan" : "wgs84",
        );
      }
      allRecords.push({
        name:
          metaName ||
          (sheetName === "Coordinates" ? "" : sheetName),
        referenceNumber: "",
        notes: "",
        points: parsed.points,
        crs: inferredCrs,
      });
      warnings.push(...parsed.warnings);
    } else {
      lastErrors = parsed.errors;
    }
  }

  if (allRecords.length) {
    return {
      points: allRecords[0].points,
      errors: [],
      warnings: [
        `Read ${allRecords.length} plot${allRecords.length === 1 ? "" : "s"} from Excel.`,
        ...warnings,
      ],
      records: allRecords,
    };
  }

  return {
    points: firstPoints,
    errors: firstPoints.length
      ? []
      : lastErrors.length
        ? lastErrors
        : ["No coordinates were found in that Excel file."],
    warnings,
    records: [],
  };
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

export type ParsedImportFile = {
  points: PlotPoint[];
  errors: string[];
  warnings: string[];
  records: ImportedRecord[];
  kind: "xlsx" | "kmz" | "kml" | "csv" | "package" | "json" | "text";
};

/**
 * Auto-detect phone/PC outputs by extension + magic bytes.
 * Handles .xlsx/.xls, .kmz, .kml, .csv/.txt, package .zip/.json/.lpkg.
 */
export function parseAnyPlotBytes(
  bytes: Uint8Array,
  fileName: string,
  textHint?: string,
): ParsedImportFile {
  const lower = fileName.toLowerCase();
  const text =
    textHint ??
    (() => {
      try {
        return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
      } catch {
        return "";
      }
    })();

  const isZip =
    bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b; // PK
  const isXlsxExt = lower.endsWith(".xlsx") || lower.endsWith(".xls");
  const looksXlsxZip =
    isZip &&
    (isXlsxExt ||
      (!lower.endsWith(".kmz") &&
        !lower.endsWith(".zip") &&
        !lower.endsWith(".lpkg") &&
        !/plots\.json/i.test(text.slice(0, 200))));

  if (isXlsxExt || (looksXlsxZip && isXlsxExt)) {
    const parsed = parseXlsxBytes(bytes);
    return { ...parsed, kind: "xlsx" };
  }

  if (lower.endsWith(".kmz") || (isZip && lower.endsWith(".kmz"))) {
    const parsed = parseKmzBytes(bytes);
    return { ...parsed, kind: "kmz" };
  }

  if (lower.endsWith(".zip") || lower.endsWith(".lpkg") || (isZip && !isXlsxExt)) {
    const records = parsePackageZip(bytes);
    if (records.length) {
      return {
        points: records[0].points,
        errors: [],
        warnings: [`Read ${records.length} plot(s) from package.`],
        records,
        kind: "package",
      };
    }
    // Zip that isn't a package — try KMZ (doc.kml) then xlsx.
    const kmz = parseKmzBytes(bytes);
    if (kmz.points.length || kmz.records.length) {
      return { ...kmz, kind: "kmz" };
    }
    const xlsx = parseXlsxBytes(bytes);
    if (xlsx.points.length || xlsx.records.length) {
      return { ...xlsx, kind: "xlsx" };
    }
    return {
      points: [],
      errors: ["No LandPlot package or coordinates were found in that zip."],
      warnings: [],
      records: [],
      kind: "package",
    };
  }

  if (lower.endsWith(".json")) {
    try {
      const decoded = JSON.parse(text) as {
        plots?: Record<string, unknown>[];
      };
      if (Array.isArray(decoded.plots)) {
        const records = decoded.plots
          .map((p) => recordFromPackage(p))
          .filter((r): r is ImportedRecord => !!r);
        if (records.length) {
          return {
            points: records[0].points,
            errors: [],
            warnings: [],
            records,
            kind: "json",
          };
        }
      }
    } catch {
      /* fall through */
    }
  }

  if (
    lower.endsWith(".kml") ||
    lower.endsWith(".xml") ||
    /<kml[\s>]/i.test(text)
  ) {
    const parsed = parseKmlCoordinates(text);
    return { ...parsed, kind: "kml" };
  }

  // CSV / text / LandPlot markers (phone & PC).
  if (text.includes(LANDPLOT_MARKER) || lower.endsWith(".csv") || lower.endsWith(".txt") || lower.endsWith(".tsv")) {
    const parsed = parseCoordinateText(text);
    return { ...parsed, kind: "csv" };
  }

  // Last resort: try Excel if zip magic, else coordinate text.
  if (isZip) {
    const xlsx = parseXlsxBytes(bytes);
    if (xlsx.points.length || xlsx.records.length || !xlsx.errors.length) {
      return { ...xlsx, kind: "xlsx" };
    }
  }

  const parsed = parseCoordinateText(text);
  return { ...parsed, kind: "text" };
}
