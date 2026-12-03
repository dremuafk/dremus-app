import { describeCrs, isGeographic } from "./crs";
import type { CoordinateSettings } from "./crs";
import type { PlotPoint } from "./geometry";
import { assessFromCrs, sideLengths } from "./geometry";
import { toWgs84Vertices } from "./transform";

export type ReportPlot = {
  name: string;
  referenceNumber?: string;
  notes?: string;
  crs: CoordinateSettings;
  points: PlotPoint[];
  areaSquareMeters?: number | null;
  perimeterMeters?: number | null;
};

/** Printable HTML report (phone/PC Generate report counterpart for web). */
export function openPlotReport(plot: ReportPlot) {
  const assessed = assessFromCrs(plot.points, plot.crs);
  const area = plot.areaSquareMeters ?? assessed.areaSquareMeters;
  const peri = plot.perimeterMeters ?? assessed.perimeterMeters;
  const verts = toWgs84Vertices(plot.points, plot.crs);
  const sides = sideLengths(plot.points, plot.crs);
  const xLabel = isGeographic(plot.crs) ? "Longitude" : "Easting";
  const yLabel = isGeographic(plot.crs) ? "Latitude" : "Northing";
  const title = plot.name.trim() || "Untitled plot";

  const rows = verts
    .map(
      (v) => `<tr>
      <td>${escapeHtml(v.name)}</td>
      <td>${fmt(v.enteredX, isGeographic(plot.crs))}</td>
      <td>${fmt(v.enteredY, isGeographic(plot.crs))}</td>
      <td>${Number.isFinite(v.latitude) ? v.latitude.toFixed(8) : "—"}</td>
      <td>${Number.isFinite(v.longitude) ? v.longitude.toFixed(8) : "—"}</td>
    </tr>`,
    )
    .join("");

  const sideRows = sides
    .map(
      (s) =>
        `<tr><td>${escapeHtml(s.label)}</td><td>${s.meters.toFixed(2)} m</td></tr>`,
    )
    .join("");

  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>${escapeHtml(title)} — report</title>
<style>
  body{font-family:Georgia,serif;color:#1F4E5F;margin:24px;line-height:1.45}
  h1{font-size:22px;margin:0 0 8px}
  table{border-collapse:collapse;width:100%;font-size:13px;margin:12px 0}
  th,td{border:1px solid #E2DDD4;padding:6px 8px;text-align:left}
  th{background:#1F4E5F12}
  .meta{font-size:14px;margin:4px 0}
  @media print{button{display:none}}
</style></head><body>
<button onclick="window.print()" style="margin-bottom:12px;padding:8px 14px">Print / Save as PDF</button>
<h1>${escapeHtml(title)}</h1>
${plot.referenceNumber ? `<p class="meta">Reference ${escapeHtml(plot.referenceNumber)}</p>` : ""}
<p class="meta"><strong>${escapeHtml(describeCrs(plot.crs))}</strong></p>
<p class="meta">Area ${area != null ? `${area.toFixed(2)} m² (${(area / 10000).toFixed(4)} ha)` : "—"}</p>
<p class="meta">Perimeter ${peri != null ? `${peri.toFixed(2)} m` : "—"}</p>
${plot.notes ? `<p class="meta">Notes: ${escapeHtml(plot.notes)}</p>` : ""}
<h2>Original coordinates</h2>
<table><thead><tr><th>Point</th><th>${xLabel}</th><th>${yLabel}</th><th>Latitude</th><th>Longitude</th></tr></thead>
<tbody>${rows}</tbody></table>
<h2>Side lengths</h2>
<table><thead><tr><th>Side</th><th>Length</th></tr></thead>
<tbody>${sideRows || "<tr><td colspan=2>Need at least two points.</td></tr>"}</tbody></table>
<p style="font-size:12px;opacity:.7;margin-top:24px">LandPlot Mapper web report. Output latitude/longitude are WGS 84.</p>
</body></html>`;

  const w = window.open("", "_blank", "noopener,noreferrer,width=900,height=700");
  if (!w) {
    window.alert("Allow pop-ups to open the report, or try again.");
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
}

function fmt(n: number, geographic: boolean) {
  return geographic ? n.toFixed(8) : n.toFixed(4);
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
