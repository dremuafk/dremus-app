/**
 * Labeled hybrid report maps for display + PDF.
 * Prefers Google Static hybrid (rich labels); falls back to Esri imagery
 * + place/road overlays via the CORS-friendly export API.
 */

import { GOOGLE_MAPS_API_KEY } from "./maps";

export type StaticMapPoint = { lat: number; lng: number };

export type StaticHybridMapOpts = {
  center: StaticMapPoint;
  radiusMeters: number;
  widthPx: number;
  heightPx: number;
  points: StaticMapPoint[];
  strokeColor?: string;
  fillColor?: string;
};

function zoomForRadiusMeters(
  lat: number,
  radiusMeters: number,
  sizePx: number,
) {
  const metersPerPixel = (radiusMeters * 2) / Math.max(80, sizePx);
  const zoom = Math.log2(
    (156543.03392 * Math.cos((lat * Math.PI) / 180)) / metersPerPixel,
  );
  return Math.min(20, Math.max(3, Math.round(zoom)));
}

function hexColor(css: string, fallback: string): string {
  const m = css.match(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/);
  if (m) {
    let h = m[1];
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    return h.toUpperCase();
  }
  const rgba = css.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgba) {
    const to = (n: string) =>
      Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, "0");
    return `${to(rgba[1])}${to(rgba[2])}${to(rgba[3])}`.toUpperCase();
  }
  return fallback;
}

function parseCssColor(
  css: string,
  fallback: [number, number, number, number],
): [number, number, number, number] {
  const rgba = css.match(
    /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/i,
  );
  if (rgba) {
    return [
      Number(rgba[1]),
      Number(rgba[2]),
      Number(rgba[3]),
      rgba[4] != null ? Number(rgba[4]) : 1,
    ];
  }
  const hex = hexColor(css, "");
  if (hex.length === 6) {
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
      1,
    ];
  }
  return fallback;
}

function bboxFromCenter(lat: number, lng: number, radiusMeters: number) {
  const latDelta = radiusMeters / 111320;
  const lngDelta =
    radiusMeters / (111320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  return {
    minLon: lng - lngDelta,
    minLat: lat - latDelta,
    maxLon: lng + lngDelta,
    maxLat: lat + latDelta,
  };
}

/** Public URL for <img> preview (Google hybrid). */
export function buildStaticHybridMapUrl(opts: StaticHybridMapOpts): string {
  const w = Math.max(120, Math.min(640, Math.round(opts.widthPx)));
  const h = Math.max(120, Math.min(640, Math.round(opts.heightPx)));
  const zoom = zoomForRadiusMeters(opts.center.lat, opts.radiusMeters, w);
  const stroke = hexColor(opts.strokeColor || "#1F4E5F", "1F4E5F");
  const fill = hexColor(opts.fillColor || "#1F4E5F", "1F4E5F");

  const params = new URLSearchParams();
  params.set("center", `${opts.center.lat},${opts.center.lng}`);
  params.set("zoom", String(zoom));
  params.set("size", `${w}x${h}`);
  params.set("scale", "2");
  params.set("maptype", "hybrid");
  params.set("format", "jpg");
  params.set("key", GOOGLE_MAPS_API_KEY);

  const valid = opts.points.filter(
    (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng),
  );
  if (valid.length >= 2) {
    const ring = [...valid, valid[0]]
      .map((p) => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`)
      .join("|");
    params.append(
      "path",
      `color:0x${stroke}FF|weight:3|fillcolor:0x${fill}88|${ring}`,
    );
  }
  for (const p of valid.slice(0, 40)) {
    params.append(
      "markers",
      `color:0x${stroke}|size:tiny|${p.lat.toFixed(6)},${p.lng.toFixed(6)}`,
    );
  }
  params.append(
    "markers",
    `color:red|size:tiny|${opts.center.lat.toFixed(6)},${opts.center.lng.toFixed(6)}`,
  );

  return `https://maps.googleapis.com/maps/api/staticmap?${params.toString()}`;
}

async function blobToDataUrl(blob: Blob): Promise<string | null> {
  if (!blob.size) return null;
  if (blob.type.includes("xml") || blob.type.includes("text")) return null;
  return await new Promise<string | null>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      resolve(result.startsWith("data:image") ? result : null);
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

async function fetchAsImage(url: string): Promise<HTMLImageElement | null> {
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob.type.startsWith("image/")) return null;
    const obj = URL.createObjectURL(blob);
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => resolve(null);
      el.src = obj;
    });
    URL.revokeObjectURL(obj);
    return img;
  } catch {
    return null;
  }
}

function esriExportUrl(
  servicePath: string,
  bbox: { minLon: number; minLat: number; maxLon: number; maxLat: number },
  w: number,
  h: number,
  transparent: boolean,
) {
  const fmt = transparent ? "png32" : "jpg";
  return (
    `https://server.arcgisonline.com/ArcGIS/rest/services/${servicePath}/MapServer/export` +
    `?bbox=${bbox.minLon},${bbox.minLat},${bbox.maxLon},${bbox.maxLat}` +
    `&bboxSR=4326&imageSR=4326&size=${w},${h}&format=${fmt}` +
    `&transparent=${transparent ? "true" : "false"}&f=image`
  );
}

/** Esri imagery + road/place/reference labels, then plot overlay. */
async function buildEsriLabeledHybridDataUrl(
  opts: StaticHybridMapOpts,
): Promise<string | null> {
  const w = Math.max(160, Math.min(800, Math.round(opts.widthPx * 1.25)));
  const h = Math.max(160, Math.min(800, Math.round(opts.heightPx * 1.25)));
  const bbox = bboxFromCenter(
    opts.center.lat,
    opts.center.lng,
    opts.radiusMeters,
  );

  const layers = [
    esriExportUrl("World_Imagery", bbox, w, h, false),
    esriExportUrl("Reference/World_Transportation", bbox, w, h, true),
    esriExportUrl("Reference/World_Boundaries_and_Places", bbox, w, h, true),
    esriExportUrl("Reference/World_Reference_Overlay", bbox, w, h, true),
  ];

  const images = await Promise.all(layers.map((url) => fetchAsImage(url)));
  if (!images[0]) return null;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  for (const img of images) {
    if (!img) continue;
    ctx.drawImage(img, 0, 0, w, h);
  }

  const project = (lat: number, lng: number) => {
    const x =
      ((lng - bbox.minLon) / (bbox.maxLon - bbox.minLon)) * w;
    const y =
      ((bbox.maxLat - lat) / (bbox.maxLat - bbox.minLat)) * h;
    return { x, y };
  };

  const valid = opts.points.filter(
    (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng),
  );
  if (valid.length >= 2) {
    const fill = parseCssColor(
      opts.fillColor || "rgba(31, 78, 95, 0.4)",
      [31, 78, 95, 0.4],
    );
    const stroke = parseCssColor(
      opts.strokeColor || "#1F4E5F",
      [31, 78, 95, 1],
    );
    ctx.beginPath();
    valid.forEach((p, i) => {
      const { x, y } = project(p.lat, p.lng);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = `rgba(${fill[0]},${fill[1]},${fill[2]},${fill[3]})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(${stroke[0]},${stroke[1]},${stroke[2]},1)`;
    ctx.lineWidth = 3;
    ctx.stroke();

    for (const p of valid) {
      const { x, y } = project(p.lat, p.lng);
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${stroke[0]},${stroke[1]},${stroke[2]},1)`;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
    }
  }

  const c = project(opts.center.lat, opts.center.lng);
  ctx.beginPath();
  ctx.arc(c.x, c.y, 7, 0, Math.PI * 2);
  ctx.fillStyle = "#E53935";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#fff";
  ctx.stroke();

  try {
    return canvas.toDataURL("image/jpeg", 0.92);
  } catch {
    return null;
  }
}

async function fetchGoogleStaticDataUrl(
  opts: StaticHybridMapOpts,
): Promise<string | null> {
  try {
    const url = buildStaticHybridMapUrl(opts);
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) return null;
    return blobToDataUrl(await res.blob());
  } catch {
    return null;
  }
}

/**
 * Data URL for PDF / offline img — Google hybrid when available,
 * otherwise Esri imagery with road & place label overlays.
 */
export async function fetchStaticMapDataUrl(
  optsOrUrl: StaticHybridMapOpts | string,
): Promise<string | null> {
  if (typeof optsOrUrl === "string") {
    try {
      const res = await fetch(optsOrUrl, { mode: "cors" });
      if (!res.ok) return null;
      return blobToDataUrl(await res.blob());
    } catch {
      return null;
    }
  }

  const google = await fetchGoogleStaticDataUrl(optsOrUrl);
  if (google) return google;
  return buildEsriLabeledHybridDataUrl(optsOrUrl);
}

/** Prefer a ready data URL for <img>; falls back to Google URL string. */
export async function resolveHybridMapSrc(
  opts: StaticHybridMapOpts,
): Promise<string> {
  const data = await fetchStaticMapDataUrl(opts);
  if (data) return data;
  return buildStaticHybridMapUrl(opts);
}
