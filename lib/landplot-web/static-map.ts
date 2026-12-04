/**
 * Report maps use the same Google hybrid tiles as the home Leaflet map
 * (lyrs=y — satellite + place/road name labels baked into the tiles).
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
      "ghybrid-v1",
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

/** Web Mercator helpers (same math Leaflet uses for Google tiles). */
const TILE = 256;

function latLngToWorld(lat: number, lng: number, zoom: number) {
  const scale = TILE * Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * scale;
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const y =
    (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function zoomForRadius(
  lat: number,
  radiusMeters: number,
  widthPx: number,
  heightPx: number,
): number {
  const spanM = radiusMeters * 2;
  const metersPerPxWanted = spanM / Math.min(widthPx, heightPx);
  const cos = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  // Earth circumference at equator / 256 ≈ 156543.03392
  const z = Math.log2((156543.03392 * cos) / metersPerPxWanted);
  return Math.max(3, Math.min(20, Math.floor(z)));
}

async function fetchTileImage(
  url: string,
): Promise<HTMLImageElement | null> {
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob.type.startsWith("image/") && blob.size < 100) return null;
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

function googleHybridTileUrl(x: number, y: number, z: number): string {
  const s = (x + y) % 4;
  return `https://mt${s}.google.com/vt/lyrs=y&x=${x}&y=${y}&z=${z}`;
}

function drawPlotOverlay(
  ctx: CanvasRenderingContext2D,
  opts: StaticHybridMapOpts,
  project: (lat: number, lng: number) => { x: number; y: number },
  w: number,
  h: number,
) {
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

/**
 * Same Google hybrid basemap as home (`lyrs=y`), stitched for PDF/panels.
 */
async function buildGoogleHybridMap(
  opts: StaticHybridMapOpts,
): Promise<string | null> {
  const w = clampSize(opts.widthPx, 200, 900);
  const h = clampSize(opts.heightPx, 160, 900);
  const zoom = zoomForRadius(
    opts.center.lat,
    opts.radiusMeters,
    w,
    h,
  );
  const centerWorld = latLngToWorld(opts.center.lat, opts.center.lng, zoom);
  const originX = centerWorld.x - w / 2;
  const originY = centerWorld.y - h / 2;

  const tileMinX = Math.floor(originX / TILE);
  const tileMinY = Math.floor(originY / TILE);
  const tileMaxX = Math.floor((originX + w) / TILE);
  const tileMaxY = Math.floor((originY + h) / TILE);
  const maxIndex = Math.pow(2, zoom) - 1;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#122018";
  ctx.fillRect(0, 0, w, h);

  const jobs: Promise<void>[] = [];
  for (let ty = tileMinY; ty <= tileMaxY; ty++) {
    for (let tx = tileMinX; tx <= tileMaxX; tx++) {
      if (ty < 0 || ty > maxIndex) continue;
      const wrappedX = ((tx % (maxIndex + 1)) + (maxIndex + 1)) % (maxIndex + 1);
      const url = googleHybridTileUrl(wrappedX, ty, zoom);
      jobs.push(
        (async () => {
          const img = await fetchTileImage(url);
          if (!img) return;
          const dx = tx * TILE - originX;
          const dy = ty * TILE - originY;
          ctx.drawImage(img, dx, dy, TILE, TILE);
        })(),
      );
    }
  }
  await Promise.all(jobs);

  const project = (lat: number, lng: number) => {
    const p = latLngToWorld(lat, lng, zoom);
    return { x: p.x - originX, y: p.y - originY };
  };
  drawPlotOverlay(ctx, opts, project, w, h);

  try {
    return canvas.toDataURL("image/jpeg", 0.92);
  } catch {
    return null;
  }
}

/** Esri imagery fallback if Google tiles fail (rare). */
async function buildEsriFallback(
  opts: StaticHybridMapOpts,
): Promise<string | null> {
  const w = clampSize(opts.widthPx, 200, 900);
  const h = clampSize(opts.heightPx, 160, 900);
  const aspect = w / Math.max(1, h);
  const shortHalf = opts.radiusMeters;
  const tall = aspect < 1;
  const halfLatM = tall ? shortHalf / Math.max(0.35, aspect) : shortHalf;
  const halfLngM = tall ? shortHalf : shortHalf * aspect;
  const latDelta = halfLatM / 111320;
  const lngDelta =
    halfLngM /
    (111320 * Math.max(0.2, Math.cos((opts.center.lat * Math.PI) / 180)));
  const bbox = {
    minLon: opts.center.lng - lngDelta,
    minLat: opts.center.lat - latDelta,
    maxLon: opts.center.lng + lngDelta,
    maxLat: opts.center.lat + latDelta,
  };
  const url =
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export" +
    `?bbox=${bbox.minLon},${bbox.minLat},${bbox.maxLon},${bbox.maxLat}` +
    `&bboxSR=4326&imageSR=4326&size=${w},${h}&dpi=96&format=jpg&transparent=false&f=image`;

  const img = await fetchTileImage(url);
  if (!img) return null;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, w, h);
  const project = (lat: number, lng: number) => ({
    x: ((lng - bbox.minLon) / (bbox.maxLon - bbox.minLon)) * w,
    y: ((bbox.maxLat - lat) / (bbox.maxLat - bbox.minLat)) * h,
  });
  drawPlotOverlay(ctx, opts, project, w, h);
  try {
    return canvas.toDataURL("image/jpeg", 0.9);
  } catch {
    return null;
  }
}

/**
 * Build (or reuse) a Google-hybrid map data URL for panels / PDF.
 */
export async function fetchStaticMapDataUrl(
  opts: StaticHybridMapOpts,
): Promise<string | null> {
  const key = cacheKeyFor(opts);
  const cached = mapCache.get(key);
  if (cached?.dataUrl) return cached.dataUrl;

  let dataUrl = await buildGoogleHybridMap(opts);
  if (!dataUrl) dataUrl = await buildEsriFallback(opts);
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
    views: {
      label: string;
      meters: number;
      widthPx: number;
      heightPx: number;
    }[];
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
