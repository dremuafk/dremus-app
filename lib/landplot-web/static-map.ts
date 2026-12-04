/**
 * Satellite report maps with place/road labels.
 * Prefers Google Static hybrid (satellite + labels). Falls back to Esri
 * imagery composited with label overlays (CORS-safe).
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

function clampSize(n: number, min = 120, max = 640) {
  return Math.max(min, Math.min(max, Math.round(n)));
}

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

/** BBox sized so geographic aspect matches the output image aspect (no stretch). */
function bboxFromCenter(
  lat: number,
  lng: number,
  radiusMeters: number,
  aspect: number,
) {
  // radiusMeters = half of the shorter map side
  const shortHalf = radiusMeters;
  const tall = aspect < 1;
  const halfLatM = tall ? shortHalf / aspect : shortHalf;
  const halfLngM = tall ? shortHalf : shortHalf * aspect;
  const latDelta = halfLatM / 111320;
  const lngDelta =
    halfLngM / (111320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  return {
    minLon: lng - lngDelta,
    minLat: lat - latDelta,
    maxLon: lng + lngDelta,
    maxLat: lat + latDelta,
  };
}

/** Google Static hybrid URL (satellite + road/place labels). */
export function buildStaticHybridMapUrl(opts: StaticHybridMapOpts): string {
  const w = clampSize(opts.widthPx);
  const h = clampSize(opts.heightPx);
  const zoom = zoomForRadiusMeters(
    opts.center.lat,
    opts.radiusMeters,
    Math.min(w, h),
  );
  const stroke = hexColor(opts.strokeColor || "#1F4E5F", "1F4E5F");
  const fill = hexColor(opts.fillColor || "#1F4E5F", "1F4E5F");

  const params = new URLSearchParams();
  params.set("center", `${opts.center.lat},${opts.center.lng}`);
  params.set("zoom", String(zoom));
  params.set("size", `${w}x${h}`);
  params.set("scale", "2");
  params.set("maptype", "hybrid");
  params.set("format", "png");
  params.set("language", "en");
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
  for (const p of valid.slice(0, 30)) {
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
  const type = blob.type || "";
  if (type.includes("xml") || type.includes("text") || type.includes("json")) {
    return null;
  }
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
    `&bboxSR=4326&imageSR=4326&size=${w},${h}&dpi=96&format=${fmt}` +
    `&transparent=${transparent ? "true" : "false"}&f=image`
  );
}

function drawPlotOverlay(
  ctx: CanvasRenderingContext2D,
  opts: StaticHybridMapOpts,
  bbox: { minLon: number; minLat: number; maxLon: number; maxLat: number },
  w: number,
  h: number,
) {
  const project = (lat: number, lng: number) => {
    const x = ((lng - bbox.minLon) / (bbox.maxLon - bbox.minLon)) * w;
    const y = ((bbox.maxLat - lat) / (bbox.maxLat - bbox.minLat)) * h;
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
    ctx.lineWidth = Math.max(2, Math.round(Math.min(w, h) / 180));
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
}

type MapLabel = { name: string; lat: number; lng: number; kind: "road" | "place" };

/** Nearby road / hotel / building names from OpenStreetMap (Overpass). */
async function fetchOsmLabels(
  bbox: { minLon: number; minLat: number; maxLon: number; maxLat: number },
): Promise<MapLabel[]> {
  const south = bbox.minLat.toFixed(6);
  const west = bbox.minLon.toFixed(6);
  const north = bbox.maxLat.toFixed(6);
  const east = bbox.maxLon.toFixed(6);
  const query = `
[out:json][timeout:18];
(
  way["highway"]["name"](${south},${west},${north},${east});
  node["name"]["tourism"](${south},${west},${north},${east});
  node["name"]["amenity"](${south},${west},${north},${east});
  node["name"]["shop"](${south},${west},${north},${east});
  node["name"]["building"](${south},${west},${north},${east});
  node["name"]["leisure"](${south},${west},${north},${east});
  node["name"]["office"](${south},${west},${north},${east});
  node["name"]["historic"](${south},${west},${north},${east});
);
out center tags 60;
`.trim();

  try {
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `data=${encodeURIComponent(query)}`,
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      elements?: Array<{
        type: string;
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: Record<string, string>;
      }>;
    };
    const out: MapLabel[] = [];
    const seen = new Set<string>();
    for (const el of json.elements || []) {
      const name = el.tags?.name?.trim();
      if (!name) continue;
      const lat = el.lat ?? el.center?.lat;
      const lng = el.lon ?? el.center?.lon;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const key = `${name.toLowerCase()}|${(lat as number).toFixed(4)}|${(lng as number).toFixed(4)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const kind =
        el.tags?.highway || el.type === "way" ? "road" : "place";
      out.push({ name, lat: lat as number, lng: lng as number, kind });
      if (out.length >= 45) break;
    }
    return out;
  } catch {
    return [];
  }
}

function drawOsmLabels(
  ctx: CanvasRenderingContext2D,
  labels: MapLabel[],
  bbox: { minLon: number; minLat: number; maxLon: number; maxLat: number },
  w: number,
  h: number,
) {
  const project = (lat: number, lng: number) => ({
    x: ((lng - bbox.minLon) / (bbox.maxLon - bbox.minLon)) * w,
    y: ((bbox.maxLat - lat) / (bbox.maxLat - bbox.minLat)) * h,
  });

  const fontSize = Math.max(11, Math.round(Math.min(w, h) / 42));
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (const label of labels) {
    const { x, y } = project(label.lat, label.lng);
    if (x < 8 || y < 8 || x > w - 8 || y > h - 8) continue;
    const text =
      label.name.length > 28 ? `${label.name.slice(0, 26)}…` : label.name;
    ctx.font =
      label.kind === "road"
        ? `600 ${fontSize}px Helvetica, Arial, sans-serif`
        : `700 ${fontSize + 1}px Helvetica, Arial, sans-serif`;
    // Halo so text stays readable on satellite imagery
    ctx.lineWidth = Math.max(3, fontSize / 3);
    ctx.strokeStyle = "rgba(0,0,0,0.72)";
    ctx.strokeText(text, x, y);
    ctx.fillStyle = label.kind === "road" ? "#ffffff" : "#FFE082";
    ctx.fillText(text, x, y);
  }
}

/**
 * Esri satellite + tile labels + OSM road/place names.
 * BBox aspect matches image aspect so geography is not stretched.
 */
async function buildEsriLabeledHybridDataUrl(
  opts: StaticHybridMapOpts,
): Promise<string | null> {
  const w = clampSize(opts.widthPx, 160, 800);
  const h = clampSize(opts.heightPx, 160, 800);
  const aspect = w / Math.max(1, h);
  const bbox = bboxFromCenter(
    opts.center.lat,
    opts.center.lng,
    opts.radiusMeters,
    aspect,
  );

  const layers = [
    esriExportUrl("World_Imagery", bbox, w, h, false),
    esriExportUrl("Reference/World_Transportation", bbox, w, h, true),
    esriExportUrl("Reference/World_Boundaries_and_Places", bbox, w, h, true),
    esriExportUrl("Reference/World_Reference_Overlay", bbox, w, h, true),
  ];

  const [images, osmLabels] = await Promise.all([
    Promise.all(layers.map((url) => fetchAsImage(url))),
    fetchOsmLabels(bbox),
  ]);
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
  drawOsmLabels(ctx, osmLabels, bbox, w, h);
  drawPlotOverlay(ctx, opts, bbox, w, h);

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
    const dataUrl = await blobToDataUrl(await res.blob());
    if (!dataUrl) return null;
    // Google hybrid already includes labels + plot path/markers in the URL.
    return dataUrl;
  } catch {
    return null;
  }
}

/**
 * Data URL for PDF / panels — Google hybrid (best labels) or Esri composite.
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

  // Prefer Google hybrid when the Static Maps API allows it; otherwise
  // Esri satellite + OSM road/place names (hotels, amenities, streets).
  const google = await Promise.race([
    fetchGoogleStaticDataUrl(optsOrUrl),
    new Promise<null>((resolve) => {
      window.setTimeout(() => resolve(null), 2800);
    }),
  ]);
  if (google) return google;
  return buildEsriLabeledHybridDataUrl(optsOrUrl);
}

export async function resolveHybridMapSrc(
  opts: StaticHybridMapOpts,
): Promise<string> {
  const data = await fetchStaticMapDataUrl(opts);
  if (data) return data;
  return buildStaticHybridMapUrl(opts);
}

/** Intrinsic pixel size of a data-URL image (for undistorted PDF placement). */
export async function probeImageSize(
  dataUrl: string,
): Promise<{ w: number; h: number } | null> {
  return await new Promise((resolve) => {
    const img = new Image();
    img.onload = () =>
      resolve({
        w: img.naturalWidth || img.width,
        h: img.naturalHeight || img.height,
      });
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}
