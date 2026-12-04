/**
 * Hybrid report maps (satellite + roads/place labels).
 * Esri World Imagery under Esri reference overlays — labels baked into tiles.
 */

export type StaticMapPoint = { lat: number; lng: number };

export type StaticHybridMapOpts = {
  center: StaticMapPoint;
  radiusMeters: number;
  widthPx: number;
  heightPx: number;
  points: StaticMapPoint[];
  strokeColor?: string;
  fillColor?: string;
  /** Optional stable cache key (e.g. view label). */
  cacheKey?: string;
};

export type PreparedMapImage = {
  label: string;
  dataUrl: string;
  widthPx: number;
  heightPx: number;
  radiusMeters: number;
};

const mapCache = new Map<string, PreparedMapImage>();

function cacheKeyFor(opts: StaticHybridMapOpts) {
  return (
    opts.cacheKey ||
    [
      "hybrid-v2",
      opts.center.lat.toFixed(5),
      opts.center.lng.toFixed(5),
      opts.radiusMeters,
      Math.round(opts.widthPx),
      Math.round(opts.heightPx),
    ].join("|")
  );
}

export function getCachedReportMap(key: string): PreparedMapImage | null {
  return mapCache.get(key) ?? null;
}

export function setCachedReportMap(image: PreparedMapImage) {
  mapCache.set(image.label, image);
  mapCache.set(
    `${image.radiusMeters}|${image.widthPx}x${image.heightPx}`,
    image,
  );
}

export function clearReportMapCache() {
  mapCache.clear();
}

function clampSize(n: number, min = 160, max = 900) {
  return Math.max(min, Math.min(max, Math.round(n)));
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

/** BBox aspect matches output image so geography is not stretched. */
function bboxFromCenter(
  lat: number,
  lng: number,
  radiusMeters: number,
  aspect: number,
) {
  const shortHalf = radiusMeters;
  const tall = aspect < 1;
  const halfLatM = tall ? shortHalf / Math.max(0.35, aspect) : shortHalf;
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
  service: string,
  bbox: { minLon: number; minLat: number; maxLon: number; maxLat: number },
  w: number,
  h: number,
  opts: { format: "jpg" | "png"; transparent: boolean },
) {
  return (
    `https://server.arcgisonline.com/ArcGIS/rest/services/${service}/MapServer/export` +
    `?bbox=${bbox.minLon},${bbox.minLat},${bbox.maxLon},${bbox.maxLat}` +
    `&bboxSR=4326&imageSR=4326&size=${w},${h}&dpi=96` +
    `&format=${opts.format}&transparent=${opts.transparent ? "true" : "false"}&f=image`
  );
}

type MapLabel = { name: string; lat: number; lng: number; kind: "road" | "place" };

const labelCache = new Map<string, MapLabel[]>();

function labelCacheKey(
  bbox: { minLon: number; minLat: number; maxLon: number; maxLat: number },
) {
  return [
    bbox.minLat.toFixed(3),
    bbox.minLon.toFixed(3),
    bbox.maxLat.toFixed(3),
    bbox.maxLon.toFixed(3),
  ].join(",");
}

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

/** OSM road/place names — tries mirrors; does not permanently cache empty results. */
async function fetchOsmLabels(
  bbox: { minLon: number; minLat: number; maxLon: number; maxLat: number },
): Promise<MapLabel[]> {
  const key = labelCacheKey(bbox);
  const hit = labelCache.get(key);
  if (hit && hit.length) return hit;

  const south = bbox.minLat.toFixed(5);
  const west = bbox.minLon.toFixed(5);
  const north = bbox.maxLat.toFixed(5);
  const east = bbox.maxLon.toFixed(5);

  const query = `
[out:json][timeout:12];
(
  way["highway"]["name"](${south},${west},${north},${east});
  node["name"]["tourism"](${south},${west},${north},${east});
  node["name"]["amenity"](${south},${west},${north},${east});
  node["name"]["shop"](${south},${west},${north},${east});
  node["name"]["building"](${south},${west},${north},${east});
  node["name"]["leisure"](${south},${west},${north},${east});
  node["name"]["office"](${south},${west},${north},${east});
  node["name"]["historic"](${south},${west},${north},${east});
  node["name"]["place"](${south},${west},${north},${east});
);
out center tags 80;
`.trim();

  const body = `data=${encodeURIComponent(query)}`;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 14000);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
        signal: controller.signal,
      });
      if (!res.ok) continue;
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
        const sk = `${name.toLowerCase()}|${(lat as number).toFixed(4)}`;
        if (seen.has(sk)) continue;
        seen.add(sk);
        out.push({
          name,
          lat: lat as number,
          lng: lng as number,
          kind: el.tags?.highway || el.type === "way" ? "road" : "place",
        });
        if (out.length >= 55) break;
      }
      if (out.length) {
        labelCache.set(key, out);
        return out;
      }
    } catch {
      /* try next mirror */
    } finally {
      window.clearTimeout(timer);
    }
  }
  return [];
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

  const fontSize = Math.max(12, Math.round(Math.min(w, h) / 38));
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (const label of labels) {
    const { x, y } = project(label.lat, label.lng);
    if (x < 10 || y < 10 || x > w - 10 || y > h - 10) continue;
    const text =
      label.name.length > 26 ? `${label.name.slice(0, 24)}…` : label.name;
    ctx.font =
      label.kind === "road"
        ? `600 ${fontSize}px Helvetica, Arial, sans-serif`
        : `700 ${fontSize + 1}px Helvetica, Arial, sans-serif`;
    ctx.lineWidth = Math.max(3, fontSize / 2.8);
    ctx.strokeStyle = "rgba(0,0,0,0.75)";
    ctx.strokeText(text, x, y);
    ctx.fillStyle = label.kind === "road" ? "#ffffff" : "#FFECB3";
    ctx.fillText(text, x, y);
  }
}

function drawPlotOverlay(
  ctx: CanvasRenderingContext2D,
  opts: StaticHybridMapOpts,
  bbox: { minLon: number; minLat: number; maxLon: number; maxLat: number },
  w: number,
  h: number,
) {
  const project = (lat: number, lng: number) => ({
    x: ((lng - bbox.minLon) / (bbox.maxLon - bbox.minLon)) * w,
    y: ((bbox.maxLat - lat) / (bbox.maxLat - bbox.minLat)) * h,
  });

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
    ctx.lineWidth = Math.max(2, Math.round(Math.min(w, h) / 160));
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

/** Hybrid satellite + Esri place/road labels + plot overlay. */
async function buildHybridLabeledMap(
  opts: StaticHybridMapOpts,
): Promise<string | null> {
  const w = clampSize(opts.widthPx, 200, 900);
  const h = clampSize(opts.heightPx, 160, 900);
  const aspect = w / Math.max(1, h);
  const bbox = bboxFromCenter(
    opts.center.lat,
    opts.center.lng,
    opts.radiusMeters,
    aspect,
  );

  const imageryPromise = fetchAsImage(
    esriExportUrl("World_Imagery", bbox, w, h, {
      format: "jpg",
      transparent: false,
    }),
  );
  const placesPromise = fetchAsImage(
    esriExportUrl("Reference/World_Boundaries_and_Places", bbox, w, h, {
      format: "png",
      transparent: true,
    }),
  );
  const roadsPromise = fetchAsImage(
    esriExportUrl("Reference/World_Transportation", bbox, w, h, {
      format: "png",
      transparent: true,
    }),
  );
  // OSM names as a backup if Esri overlays are sparse.
  const labelsPromise = fetchOsmLabels(bbox);

  const imagery = await imageryPromise;
  if (!imagery) return null;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.drawImage(imagery, 0, 0, w, h);

  const [places, roads] = await Promise.all([placesPromise, roadsPromise]);
  if (roads) ctx.drawImage(roads, 0, 0, w, h);
  if (places) ctx.drawImage(places, 0, 0, w, h);

  // Extra OSM text if reference layers came back empty / incomplete.
  if (!places && !roads) {
    const labels = await Promise.race([
      labelsPromise,
      new Promise<MapLabel[]>((resolve) => {
        window.setTimeout(() => resolve([]), 2500);
      }),
    ]);
    if (labels.length) drawOsmLabels(ctx, labels, bbox, w, h);
  }

  drawPlotOverlay(ctx, opts, bbox, w, h);

  try {
    return canvas.toDataURL("image/jpeg", 0.9);
  } catch {
    return null;
  }
}

/**
 * Build (or reuse) a hybrid map data URL for panels / PDF.
 */
export async function fetchStaticMapDataUrl(
  opts: StaticHybridMapOpts,
): Promise<string | null> {
  const key = cacheKeyFor(opts);
  const cached = mapCache.get(key);
  if (cached?.dataUrl) return cached.dataUrl;

  const dataUrl = await buildHybridLabeledMap(opts);
  if (!dataUrl) return null;

  const prepared: PreparedMapImage = {
    label: opts.cacheKey || `${opts.radiusMeters}m`,
    dataUrl,
    widthPx: clampSize(opts.widthPx, 200, 900),
    heightPx: clampSize(opts.heightPx, 160, 900),
    radiusMeters: opts.radiusMeters,
  };
  mapCache.set(key, prepared);
  if (opts.cacheKey) mapCache.set(opts.cacheKey, prepared);
  return dataUrl;
}

export async function resolveHybridMapSrc(
  opts: StaticHybridMapOpts,
): Promise<string> {
  const data = await fetchStaticMapDataUrl(opts);
  return data || "";
}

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

/** Prepare all report map views in parallel (shared with on-screen panels). */
export async function prepareReportMaps(
  opts: {
    center: StaticMapPoint;
    points: StaticMapPoint[];
    strokeColor: string;
    fillColor: string;
    views: { label: string; meters: number; widthPx: number; heightPx: number }[];
  },
): Promise<PreparedMapImage[]> {
  const results = await Promise.all(
    opts.views.map(async (view) => {
      const cached = getCachedReportMap(view.label);
      if (cached?.dataUrl) return cached;

      const dataUrl = await fetchStaticMapDataUrl({
        center: opts.center,
        radiusMeters: view.meters,
        widthPx: view.widthPx,
        heightPx: view.heightPx,
        points: opts.points,
        strokeColor: opts.strokeColor,
        fillColor: opts.fillColor,
        cacheKey: view.label,
      });
      if (!dataUrl) return null;
      const probed = await probeImageSize(dataUrl);
      const prepared: PreparedMapImage = {
        label: view.label,
        dataUrl,
        widthPx: probed?.w ?? view.widthPx,
        heightPx: probed?.h ?? view.heightPx,
        radiusMeters: view.meters,
      };
      setCachedReportMap(prepared);
      return prepared;
    }),
  );
  return results.filter((x): x is PreparedMapImage => !!x);
}
