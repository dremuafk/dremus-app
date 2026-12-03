import type { PlotPoint } from "./geometry";

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function parseNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/,/g, "");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** Parse pasted / CSV / TXT lines into plot points (name optional). */
export function parseCoordinateText(input: string): {
  points: PlotPoint[];
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];
  const points: PlotPoint[] = [];

  const lines = input
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  if (!lines.length) {
    return { points: [], errors: ["Paste or upload some coordinates first."], warnings };
  }

  let start = 0;
  const firstCells = splitRow(lines[0]);
  if (looksLikeHeader(firstCells)) {
    warnings.push("First row treated as a header.");
    start = 1;
  }

  for (let i = start; i < lines.length; i++) {
    const cells = splitRow(lines[i]);
    const nums = cells
      .map((c, idx) => ({ idx, n: parseNumber(c) }))
      .filter((c) => c.n != null) as { idx: number; n: number }[];

    if (nums.length < 2) {
      warnings.push(`Skipped line (need two numbers): ${lines[i]}`);
      continue;
    }

    // Prefer last two numeric cells as X/Y (lon/lat or easting/northing).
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

  return { points, errors, warnings };
}

function splitRow(line: string): string[] {
  if (line.includes("\t")) return line.split("\t").map((c) => c.trim());
  if (line.includes(";")) return line.split(";").map((c) => c.trim());
  if (line.includes(",")) {
    // CSV with possible quoted cells — simple split is enough for survey tables.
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

export function pointsToCsv(
  points: PlotPoint[],
  mode: "wgs84" | "meters",
): string {
  const xh = mode === "wgs84" ? "longitude" : "easting_m";
  const yh = mode === "wgs84" ? "latitude" : "northing_m";
  const rows = [`name,${xh},${yh}`, ...points.map((p) => `${escapeCsv(p.name)},${p.x},${p.y}`)];
  return rows.join("\n");
}

export function pointsToKml(
  name: string,
  points: PlotPoint[],
  mode: "wgs84" | "meters",
): string {
  const ring =
    mode === "wgs84"
      ? [...points, points[0]]
          .map((p) => `${p.x},${p.y},0`)
          .join(" ")
      : "";

  const placemarks =
    mode === "wgs84"
      ? points
          .map(
            (p) => `
      <Placemark>
        <name>${escapeXml(p.name)}</name>
        <Point><coordinates>${p.x},${p.y},0</coordinates></Point>
      </Placemark>`,
          )
          .join("")
      : "";

  const polygon =
    mode === "wgs84" && points.length >= 3
      ? `
    <Placemark>
      <name>${escapeXml(name)}</name>
      <Polygon>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>${ring}</coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>
    </Placemark>`
      : "";

  const note =
    mode === "meters"
      ? `<!-- Grid meters export: vertices listed as ExtendedData only; reproject before GIS use. -->
    <Placemark>
      <name>${escapeXml(name)} (grid meters)</name>
      <description>${escapeXml(
        points.map((p) => `${p.name}: ${p.x}, ${p.y}`).join("\n"),
      )}</description>
      <Point><coordinates>0,0,0</coordinates></Point>
    </Placemark>`
      : `${polygon}${placemarks}`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${escapeXml(name)}</name>
    ${note}
  </Document>
</kml>
`;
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

/** Best-effort KML/KMZ-as-text coordinate ring import. */
export function parseKmlCoordinates(input: string): {
  points: PlotPoint[];
  errors: string[];
  warnings: string[];
} {
  const warnings: string[] = [];
  const errors: string[] = [];
  const match = input.match(/<coordinates[^>]*>([\s\S]*?)<\/coordinates>/i);
  if (!match) {
    return {
      points: [],
      errors: ["No <coordinates> block found in that KML."],
      warnings,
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
  // Drop closing duplicate of first vertex if present.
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
  return { points, errors, warnings };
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
