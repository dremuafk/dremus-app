import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  query,
  orderBy,
  limit,
  Timestamp,
  deleteField,
  type DocumentData,
} from "firebase/firestore";
import { auth, db, FUNCTIONS_BASE } from "./firebase";
import { apps as staticApps, type AppItem } from "./apps";
import { resolveMediaUrl, resolvePublicUrl } from "./paths";
import {
  mapAppPage,
  sanitizeAppPage,
  type AppPageContent,
} from "./app-page";

export type SiteApp = AppItem & {
  visible: boolean;
  downloadsPaused: boolean;
  requiresPhrase: boolean;
  /** Paid Windows license price set in admin. 0 means price on request. */
  licensePrice?: number;
  licenseCurrency?: string;
  paymentInstructions?: string;
  /** Listed publicly but downloads are disabled with an in-progress notice. */
  inProgress: boolean;
  sortOrder: number;
  /**
   * Default Windows license re-check interval in minutes for new activations.
   * `0` = never (infinity). Copied onto each PC activation at claim time.
   * Default: 14 days.
   */
  licenseCheckIntervalMinutes?: number;
  /** @deprecated Prefer licenseCheckIntervalMinutes */
  licenseCheckDays?: number;
  /** Public “last updated” date (set in admin / when a build is uploaded). */
  lastUpdatedAt?: string;
  /** Internal Firestore save timestamp. */
  updatedAt?: string;
  /** Editable marketing page sections for this app. */
  page?: AppPageContent;
};

export type PcActivation = {
  id: string;
  machineId: string;
  phraseCode: string;
  downloadId: string;
  app: string;
  revoked: boolean;
  activatedAt: string;
  /** 0 = never re-check online. */
  licenseCheckIntervalMinutes: number;
  trial?: boolean;
  licenseExpiresAt?: string;
};

/** 0 = infinity (no forced online re-check). Otherwise 1 minute … ~100 years. */
export function normalizeLicenseCheckIntervalMinutes(
  value: unknown,
  fallback = 14 * 24 * 60,
): number {
  if (value === null || value === undefined || value === "") return fallback;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  const rounded = Math.floor(n);
  if (rounded <= 0) return 0;
  return Math.min(100 * 365 * 24 * 60, rounded);
}

/** Read interval from mixed legacy day / new minute fields. */
export function readLicenseCheckIntervalMinutes(
  data: Record<string, unknown> | DocumentData | undefined,
  fallback = 14 * 24 * 60,
): number {
  if (!data) return fallback;
  if (data.licenseCheckIntervalMinutes !== undefined && data.licenseCheckIntervalMinutes !== null) {
    return normalizeLicenseCheckIntervalMinutes(data.licenseCheckIntervalMinutes, fallback);
  }
  if (data.licenseCheckDays !== undefined && data.licenseCheckDays !== null) {
    const days = Number(data.licenseCheckDays);
    if (Number.isFinite(days) && days <= 0) return 0;
    if (Number.isFinite(days)) return normalizeLicenseCheckIntervalMinutes(days * 24 * 60, fallback);
  }
  return fallback;
}

export type LicenseIntervalUnit = "minute" | "hour" | "day" | "infinity";

export function splitLicenseInterval(minutes: number): {
  amount: number;
  unit: LicenseIntervalUnit;
} {
  const m = normalizeLicenseCheckIntervalMinutes(minutes, 14 * 24 * 60);
  if (m === 0) return { amount: 0, unit: "infinity" };
  if (m % (24 * 60) === 0) return { amount: m / (24 * 60), unit: "day" };
  if (m % 60 === 0) return { amount: m / 60, unit: "hour" };
  return { amount: m, unit: "minute" };
}

export function combineLicenseInterval(amount: number, unit: LicenseIntervalUnit): number {
  if (unit === "infinity") return 0;
  const n = Math.max(1, Math.floor(Number(amount) || 1));
  if (unit === "minute") return normalizeLicenseCheckIntervalMinutes(n, n);
  if (unit === "hour") return normalizeLicenseCheckIntervalMinutes(n * 60, n * 60);
  return normalizeLicenseCheckIntervalMinutes(n * 24 * 60, n * 24 * 60);
}

export function formatLicenseInterval(minutes: number): string {
  const { amount, unit } = splitLicenseInterval(minutes);
  if (unit === "infinity") return "Never (no re-check)";
  if (unit === "minute") return amount === 1 ? "Every 1 minute" : `Every ${amount} minutes`;
  if (unit === "hour") return amount === 1 ? "Every 1 hour" : `Every ${amount} hours`;
  return amount === 1 ? "Every 1 day" : `Every ${amount} days`;
}

/** Format a public last-updated value for app cards and detail pages. */
export function formatAppLastUpdated(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** Value for `<input type="datetime-local" />` from an ISO / Date string. */
export function toDateTimeLocalValue(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export type PhraseCode = {
  id: string;
  code: string;
  appId: string;
  company: string;
  note: string;
  maxDownloads: number;
  downloadCount: number;
  active: boolean;
  /** Groups codes created together for one company order. */
  batchId?: string;
  /** Always true for newly generated one-time codes. */
  singleUse?: boolean;
  trial?: boolean;
  renewal?: boolean;
  boundMachineId?: string;
  createdAt: string;
};

export type LicensePayment = {
  id: string;
  name: string;
  email: string;
  phone: string;
  appId: string;
  machineId: string;
  method: string;
  note: string;
  storagePath: string;
  status: "pending" | "approved" | "rejected" | string;
  phraseCode: string;
  rejectReason: string;
  createdAt: string;
};

export type PhraseUseStatus = "unused" | "downloaded" | "activated" | "off";

export type DownloadLog = {
  id: string;
  phraseId: string;
  phraseCode: string;
  appId: string;
  ip: string;
  userAgent: string;
  at: string;
  activated: boolean;
  machineId?: string;
  revoked: boolean;
};

export function phraseUseStatus(
  phrase: PhraseCode,
  downloads: DownloadLog[],
): PhraseUseStatus {
  if (!phrase.active && phrase.downloadCount <= 0) return "off";
  if (phrase.downloadCount <= 0) return "unused";
  const events = downloads.filter(
    (d) =>
      (d.phraseCode === phrase.code || d.phraseId === phrase.id) && !d.revoked,
  );
  if (events.some((d) => d.activated)) return "activated";
  return "downloaded";
}

export function phraseStatusLabel(status: PhraseUseStatus): string {
  switch (status) {
    case "unused":
      return "Unused";
    case "downloaded":
      return "Downloaded";
    case "activated":
      return "Activated";
    case "off":
      return "Off";
  }
}

function mapVideos(raw: unknown): AppItem["promoVideos"] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const row = item as { title?: string; url?: string };
      const url = row.url ? String(row.url).trim() : "";
      if (!url) return null;
      return { title: String(row.title || "Video"), url };
    })
    .filter((v): v is NonNullable<typeof v> => !!v);
}

function mapLinks(raw: unknown): AppItem["extraLinks"] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const row = item as { label?: string; url?: string };
      const url = row.url ? String(row.url).trim() : "";
      if (!url) return null;
      return { label: String(row.label || "Link"), url };
    })
    .filter((v): v is NonNullable<typeof v> => !!v);
}

function sanitizeWindowsDownloadUrl(id: string, raw: unknown): string | undefined {
  const value = raw ? String(raw).trim() : "";
  if (id === "landplot-mapper") return "private";
  if (!value) return undefined;
  if (/github\.io\/.+\/downloads\/.+\.exe/i.test(value)) return undefined;
  if (/\/downloads\/.+\.exe/i.test(value)) return undefined;
  return resolvePublicUrl(value);
}

function mapApp(id: string, data: DocumentData): SiteApp {
  const screenshots = Array.isArray(data.screenshots)
    ? data.screenshots.map((s) => resolveMediaUrl(String(s))).filter(Boolean)
    : [];
  const gallery = Array.isArray(data.gallery)
    ? data.gallery.map((s) => resolveMediaUrl(String(s))).filter(Boolean)
    : [];
  return {
    id,
    name: String(data.name || id),
    tagline: String(data.tagline || ""),
    description: String(data.description || ""),
    version: String(data.version || ""),
    category: String(data.category || "Apps"),
    platforms: Array.isArray(data.platforms) ? data.platforms : [],
    windowsDownloadUrl: sanitizeWindowsDownloadUrl(id, data.windowsDownloadUrl),
    playStoreUrl: data.playStoreUrl ? String(data.playStoreUrl) : undefined,
    webAppUrl: data.webAppUrl
      ? resolvePublicUrl(String(data.webAppUrl))
      : undefined,
    accent: String(data.accent || "#3d7ea6"),
    icon: data.icon ? resolveMediaUrl(String(data.icon)) || undefined : undefined,
    cover: data.cover ? resolveMediaUrl(String(data.cover)) || undefined : undefined,
    screenshots,
    gallery,
    features: Array.isArray(data.features) ? data.features.map(String) : [],
    notes: Array.isArray(data.notes) ? data.notes.map(String).filter((n) => n.trim()) : [],
    promoVideos: mapVideos(data.promoVideos),
    extraLinks: mapLinks(data.extraLinks),
    page: mapAppPage(data.page, {
      id,
      name: String(data.name || id),
      tagline: String(data.tagline || ""),
      description: String(data.description || ""),
      version: String(data.version || ""),
      category: String(data.category || "Apps"),
      webAppUrl: data.webAppUrl ? String(data.webAppUrl) : undefined,
      screenshots,
      gallery,
      features: Array.isArray(data.features) ? data.features.map(String) : [],
      notes: Array.isArray(data.notes) ? data.notes.map(String) : [],
      promoVideos: mapVideos(data.promoVideos),
      inProgress: data.inProgress === true,
    }),
    visible: data.visible !== false,
    downloadsPaused: data.downloadsPaused === true,
    inProgress: data.inProgress === true,
    // LandPlot Mapper Windows builds always need an admin phrase seat.
    requiresPhrase: id === "landplot-mapper" ? true : data.requiresPhrase === true,
    licensePrice: Number.isFinite(Number(data.licensePrice)) ? Number(data.licensePrice) : 0,
    licenseCurrency: String(data.licenseCurrency || "ETB").trim() || "ETB",
    paymentInstructions: String(data.paymentInstructions || ""),
    storyRevision:
      typeof data.storyRevision === "number" ? data.storyRevision : 0,
    sortOrder: typeof data.sortOrder === "number" ? data.sortOrder : 0,
    licenseCheckIntervalMinutes: readLicenseCheckIntervalMinutes(data),
    licenseCheckDays:
      readLicenseCheckIntervalMinutes(data) === 0
        ? 0
        : Math.max(1, Math.round(readLicenseCheckIntervalMinutes(data) / (24 * 60))),
    lastUpdatedAt:
      data.lastUpdatedAt?.toDate?.()?.toISOString?.() ||
      (typeof data.lastUpdatedAt === "string" ? data.lastUpdatedAt : undefined) ||
      data.updatedAt?.toDate?.()?.toISOString?.() ||
      (typeof data.updatedAt === "string" ? data.updatedAt : undefined),
    updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() || data.updatedAt || undefined,
  };
}

/** Prefer packaged public/ media for known apps (fast on GH Pages). */
export function mergeWithLocalMedia(remote: SiteApp, local?: SiteApp | null): SiteApp;
export function mergeWithLocalMedia(remote: SiteApp[], local: SiteApp[]): SiteApp[];
export function mergeWithLocalMedia(
  remote: SiteApp | SiteApp[],
  local?: SiteApp | SiteApp[] | null,
): SiteApp | SiteApp[] {
  if (Array.isArray(remote)) {
    const byId = new Map((local as SiteApp[]).map((app) => [app.id, app]));
    return remote.map((app) => mergeWithLocalMedia(app, byId.get(app.id) || null));
  }
  const base = (local as SiteApp | null | undefined) || null;
  if (!base) return remote;
  const preferLocalStory =
    (base.storyRevision || 0) > (remote.storyRevision || 0);
  const platforms = preferLocalStory
    ? [...(base.platforms || [])]
    : [...(remote.platforms || [])];
  // Keep packaged web/online availability even when Firestore is older.
  if (base.platforms?.includes("web") && !platforms.includes("web")) {
    platforms.push("web");
  }

  return {
    ...remote,
    ...(preferLocalStory
      ? {
          name: base.name,
          tagline: base.tagline,
          description: base.description,
          version: base.version,
          category: base.category,
          features: base.features,
          notes: base.notes,
          storyRevision: base.storyRevision,
        }
      : {}),
    platforms,
    webAppUrl: base.webAppUrl || remote.webAppUrl,
    windowsDownloadUrl:
      base.id === "landplot-mapper" ? "private" : remote.windowsDownloadUrl,
    icon: base.icon || remote.icon,
    cover: base.cover || remote.cover,
    screenshots: base.screenshots?.length ? base.screenshots : remote.screenshots,
    gallery: base.gallery?.length ? base.gallery : remote.gallery,
  };
}

function staticAsSiteApps(): SiteApp[] {
  return staticApps.map((app, index) => ({
    ...app,
    visible: true,
    downloadsPaused: false,
    inProgress: app.id === "building-boq",
    requiresPhrase: app.id === "landplot-mapper",
    licensePrice: 0,
    licenseCurrency: "ETB",
    paymentInstructions: "",
    licenseCheckIntervalMinutes: 14 * 24 * 60,
    sortOrder: index,
    notes: app.notes || [],
    promoVideos: app.promoVideos || [],
    extraLinks: app.extraLinks || [],
    gallery: app.gallery || [],
  }));
}

export async function loadPublicAppById(id: string): Promise<SiteApp | null> {
  const wanted = id.trim();
  if (!wanted) return null;
  const local = staticAsSiteApps().find((app) => app.id === wanted) || null;
  try {
    const snap = await getDoc(doc(db, "site_apps", wanted));
    if (snap.exists()) {
      const app = mapApp(snap.id, snap.data());
      if (!app.visible) return null;
      return mergeWithLocalMedia(app, local);
    }
  } catch {
    /* fall through to static */
  }
  return local && local.visible ? local : null;
}

/** Public catalog: Firestore when available, else static fallback. */
let publicAppsInflight: Promise<SiteApp[]> | null = null;
let publicAppsCache: SiteApp[] | null = null;

/** Shared public catalog fetch — dedupes Banner/AppsSection/AppsCatalog on one visit. */
export async function loadPublicApps(): Promise<SiteApp[]> {
  if (publicAppsCache) return publicAppsCache;
  if (publicAppsInflight) return publicAppsInflight;

  const local = staticAsSiteApps();
  publicAppsInflight = (async () => {
    try {
      const snap = await getDocs(collection(db, "site_apps"));
      if (snap.empty) {
        return local.filter((a) => a.visible);
      }
      return mergeWithLocalMedia(
        snap.docs
          .map((d) => mapApp(d.id, d.data()))
          .filter((a) => a.visible)
          .sort((a, b) => a.sortOrder - b.sortOrder),
        local,
      );
    } catch {
      return local.filter((a) => a.visible);
    }
  })()
    .then((list) => {
      publicAppsCache = list;
      return list;
    })
    .finally(() => {
      publicAppsInflight = null;
    });

  return publicAppsInflight;
}

export async function loadAllAppsAdmin(): Promise<SiteApp[]> {
  const local = staticAsSiteApps();
  const snap = await getDocs(collection(db, "site_apps"));
  if (snap.empty) {
    return local;
  }
  // Prefer fast packaged icons/screenshots when present; keep admin uploads for custom apps.
  return mergeWithLocalMedia(
    snap.docs.map((d) => mapApp(d.id, d.data())).sort((a, b) => a.sortOrder - b.sortOrder),
    local,
  );
}

/** Seed static apps into Firestore once (admin). */
export async function seedAppsFromStatic(): Promise<void> {
  for (let i = 0; i < staticApps.length; i++) {
    const app = staticApps[i];
    const ref = doc(db, "site_apps", app.id);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const remoteRev =
        typeof existing.data()?.storyRevision === "number"
          ? existing.data()!.storyRevision
          : 0;
      const localRev = app.storyRevision || 0;
      // Push newer static story copy (e.g. plugin framing) without wiping admin flags.
      if (localRev > remoteRev) {
        await setDoc(
          ref,
          {
            name: app.name,
            tagline: app.tagline,
            description: app.description,
            version: app.version,
            category: app.category,
            platforms: app.platforms,
            features: app.features || [],
            notes: app.notes || [],
            storyRevision: localRev,
            inProgress: app.id === "building-boq" ? true : existing.data()?.inProgress === true,
            updatedAt: Timestamp.now(),
          },
          { merge: true },
        );
      }
      continue;
    }
    await setDoc(ref, {
      ...app,
      visible: true,
      downloadsPaused: false,
      inProgress: app.id === "building-boq",
      requiresPhrase: app.id === "landplot-mapper",
      storyRevision: app.storyRevision || 0,
      sortOrder: i,
      updatedAt: Timestamp.now(),
    });
  }
}

export async function saveSiteApp(app: SiteApp): Promise<void> {
  publicAppsCache = null;
  const { id, updatedAt: _u, ...rest } = app;
  const optionalUrl = (value?: string) => {
    const trimmed = value?.trim() || "";
    return trimmed ? trimmed : deleteField();
  };
  let lastUpdatedAt: ReturnType<typeof Timestamp.fromDate> | ReturnType<typeof deleteField> =
    deleteField();
  if (rest.lastUpdatedAt) {
    const parsed = new Date(rest.lastUpdatedAt);
    if (!Number.isNaN(parsed.getTime())) {
      lastUpdatedAt = Timestamp.fromDate(parsed);
    }
  }
  const payload: Record<string, unknown> = {
    name: rest.name,
    tagline: rest.tagline || "",
    description: rest.description || "",
    version: rest.version || "",
    category: rest.category || "Apps",
    platforms: rest.platforms || [],
    accent: rest.accent || "#3d7ea6",
    windowsDownloadUrl:
      id === "landplot-mapper" ? "private" : optionalUrl(rest.windowsDownloadUrl),
    playStoreUrl: optionalUrl(rest.playStoreUrl),
    webAppUrl: optionalUrl(rest.webAppUrl),
    icon: optionalUrl(rest.icon),
    cover: optionalUrl(rest.cover),
    screenshots: rest.screenshots || [],
    gallery: rest.gallery || [],
    features: rest.features || [],
    notes: (rest.notes || []).map((n) => n.trim()).filter(Boolean),
    promoVideos: (rest.promoVideos || [])
      .map((v) => ({
        title: (v.title || "Video").trim() || "Video",
        url: (v.url || "").trim(),
      }))
      .filter((v) => !!v.url),
    extraLinks: (rest.extraLinks || [])
      .map((l) => ({
        label: (l.label || "Link").trim() || "Link",
        url: (l.url || "").trim(),
      }))
      .filter((l) => !!l.url),
    page: sanitizeAppPage(rest.page, { ...rest, id }),
    visible: rest.visible !== false,
    downloadsPaused: !!rest.downloadsPaused,
    inProgress: !!rest.inProgress,
    requiresPhrase: id === "landplot-mapper" ? true : !!rest.requiresPhrase,
    licensePrice: Number.isFinite(Number(rest.licensePrice)) ? Math.max(0, Number(rest.licensePrice)) : 0,
    licenseCurrency: String(rest.licenseCurrency || "ETB").trim() || "ETB",
    paymentInstructions: String(rest.paymentInstructions || "").trim(),
    storyRevision:
      typeof rest.storyRevision === "number" ? rest.storyRevision : 0,
    sortOrder: typeof rest.sortOrder === "number" ? rest.sortOrder : 0,
    licenseCheckIntervalMinutes: normalizeLicenseCheckIntervalMinutes(
      rest.licenseCheckIntervalMinutes ??
        (rest.licenseCheckDays != null ? Number(rest.licenseCheckDays) * 24 * 60 : undefined),
      14 * 24 * 60,
    ),
    lastUpdatedAt,
    updatedAt: Timestamp.now(),
  };
  await setDoc(doc(db, "site_apps", id), payload, { merge: true });
}

export async function deleteSiteApp(id: string): Promise<void> {
  publicAppsCache = null;
  await deleteDoc(doc(db, "site_apps", id));
}

/** Persist catalog order. Index in the array becomes sortOrder on the site / home page. */
export async function saveAppsOrder(orderedIds: string[]): Promise<void> {
  publicAppsCache = null;
  await Promise.all(
    orderedIds.map((id, index) =>
      setDoc(
        doc(db, "site_apps", id),
        { sortOrder: index, updatedAt: Timestamp.now() },
        { merge: true },
      ),
    ),
  );
}

export function normalizePhrase(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, "-");
}

export async function listPhrases(): Promise<PhraseCode[]> {
  const snap = await getDocs(collection(db, "download_phrases"));
  return snap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        code: String(data.code || ""),
        appId: String(data.appId || "landplot-mapper"),
        company: String(data.company || ""),
        note: String(data.note || ""),
        maxDownloads: Number(data.maxDownloads || 0),
        downloadCount: Number(data.downloadCount || 0),
        active: data.active !== false,
        batchId: data.batchId ? String(data.batchId) : undefined,
        singleUse: data.singleUse === true || Number(data.maxDownloads || 0) === 1,
        trial: data.trial === true,
        renewal: data.renewal === true,
        boundMachineId: data.boundMachineId ? String(data.boundMachineId) : undefined,
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || String(data.createdAt || ""),
      } satisfies PhraseCode;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function randomCodeChunk(len = 4): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < len; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

/** Build a unique one-time phrase code, optionally seeded from company name. */
export async function mintUniquePhraseCode(company = ""): Promise<string> {
  const slug = normalizePhrase(company)
    .replace(/[^A-Z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 10);
  const prefix = slug || "PC";
  for (let attempt = 0; attempt < 40; attempt++) {
    const code = normalizePhrase(`${prefix}-${randomCodeChunk(4)}-${randomCodeChunk(4)}`);
    const existing = await getDoc(doc(db, "download_phrases", code));
    if (!existing.exists()) return code;
  }
  return normalizePhrase(`${prefix}-${Date.now().toString(36).toUpperCase()}-${randomCodeChunk(3)}`);
}

export async function upsertPhrase(input: {
  id?: string;
  code: string;
  appId: string;
  company: string;
  note: string;
  maxDownloads: number;
  active: boolean;
  batchId?: string;
  singleUse?: boolean;
}): Promise<string> {
  const code = normalizePhrase(input.code);
  // Doc id == code so the public site can get() without listing all phrases.
  const id = code;
  const ref = doc(db, "download_phrases", id);
  const existing = await getDoc(ref);
  const singleUse = input.singleUse !== false && Math.max(0, Math.floor(input.maxDownloads)) <= 1;
  await setDoc(
    ref,
    {
      code,
      appId: input.appId,
      company: input.company,
      note: input.note,
      // One-time codes are always 1 seat. Legacy multi-seat edits still allowed if singleUse false.
      maxDownloads: singleUse ? 1 : Math.max(0, Math.floor(input.maxDownloads)),
      active: input.active,
      singleUse,
      batchId: input.batchId || existing.data()?.batchId || null,
      downloadCount: existing.exists() ? Number(existing.data()?.downloadCount || 0) : 0,
      createdAt: existing.exists()
        ? existing.data()?.createdAt || Timestamp.now()
        : Timestamp.now(),
      updatedAt: Timestamp.now(),
    },
    { merge: true },
  );
  return id;
}

/**
 * Create N unique single-use phrase codes for one company order.
 * Each code may download + activate once, then is spent.
 */
export async function bulkCreatePhrases(input: {
  company: string;
  note: string;
  appId: string;
  count: number;
}): Promise<{ batchId: string; codes: string[] }> {
  const count = Math.max(1, Math.min(200, Math.floor(input.count)));
  const company = input.company.trim();
  if (!company) throw new Error("Enter a company / client name.");
  const batchId = `batch-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const code = await mintUniquePhraseCode(company);
    await upsertPhrase({
      code,
      appId: input.appId || "landplot-mapper",
      company,
      note: input.note,
      maxDownloads: 1,
      active: true,
      singleUse: true,
      batchId,
    });
    codes.push(code);
  }
  return { batchId, codes };
}

export async function setPhraseActive(id: string, active: boolean): Promise<void> {
  await updateDoc(doc(db, "download_phrases", id), {
    active,
    updatedAt: Timestamp.now(),
  });
}

export async function deletePhrase(id: string): Promise<void> {
  await deleteDoc(doc(db, "download_phrases", id));
}

/** Delete many phrases (chunks of 400 for Firestore batch limits). */
export async function deletePhrases(ids: string[]): Promise<number> {
  const unique = [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
  const chunkSize = 400;
  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const id of chunk) {
      batch.delete(doc(db, "download_phrases", id));
    }
    await batch.commit();
  }
  return unique.length;
}

export async function listDownloads(limitCount = 100): Promise<DownloadLog[]> {
  const snap = await getDocs(
    query(collection(db, "download_events"), orderBy("at", "desc"), limit(limitCount)),
  );
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      phraseId: String(data.phraseId || ""),
      phraseCode: String(data.phraseCode || ""),
      appId: String(data.appId || ""),
      ip: String(data.ip || ""),
      userAgent: String(data.userAgent || ""),
      at: data.at?.toDate?.()?.toISOString?.() || String(data.at || ""),
      activated: data.activated === true,
      machineId: data.machineId ? String(data.machineId) : undefined,
      revoked: data.revoked === true,
    } satisfies DownloadLog;
  });
}

export async function revokeDownload(id: string, revoked = true): Promise<void> {
  await updateDoc(doc(db, "download_events", id), {
    revoked,
    revokedAt: Timestamp.now(),
  });
}

/** Permanently delete a download log row. Frees one phrase seat when the event was still valid. */
export async function deleteDownload(id: string): Promise<void> {
  const eventRef = doc(db, "download_events", id);
  const snap = await getDoc(eventRef);
  if (!snap.exists()) return;
  const data = snap.data();
  const phraseCode = String(data.phraseCode || data.phraseId || "");
  const wasCounted = data.revoked !== true;

  await deleteDoc(eventRef);

  if (wasCounted && phraseCode) {
    const phraseRef = doc(db, "download_phrases", phraseCode);
    const phraseSnap = await getDoc(phraseRef);
    if (phraseSnap.exists()) {
      const count = Number(phraseSnap.data()?.downloadCount || 0);
      const next = Math.max(0, count - 1);
      await updateDoc(phraseRef, {
        downloadCount: next,
        // Freeing the only seat on a one-time code can make it usable again if admin restores.
        ...(next === 0 ? { active: true } : {}),
        updatedAt: Timestamp.now(),
      });
    }
  }
}

export async function listActivations(limitCount = 100): Promise<PcActivation[]> {
  const snap = await getDocs(
    query(collection(db, "pc_activations"), orderBy("activatedAt", "desc"), limit(limitCount)),
  );
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      machineId: String(data.machineId || ""),
      phraseCode: String(data.phraseCode || ""),
      downloadId: String(data.downloadId || ""),
      app: String(data.app || ""),
      revoked: data.revoked === true,
      activatedAt: data.activatedAt?.toDate?.()?.toISOString?.() || String(data.activatedAt || ""),
      licenseCheckIntervalMinutes: readLicenseCheckIntervalMinutes(data),
      trial: data.trial === true,
      licenseExpiresAt:
        data.licenseExpiresAt?.toDate?.()?.toISOString?.() ||
        (data.licenseExpiresAt ? String(data.licenseExpiresAt) : undefined),
    } satisfies PcActivation;
  });
}

export async function revokeActivation(id: string, revoked = true): Promise<void> {
  await updateDoc(doc(db, "pc_activations", id), {
    revoked,
    revokedAt: Timestamp.now(),
  });
}

export async function setActivationLicenseInterval(
  id: string,
  licenseCheckIntervalMinutes: number,
): Promise<void> {
  await updateDoc(doc(db, "pc_activations", id), {
    licenseCheckIntervalMinutes: normalizeLicenseCheckIntervalMinutes(
      licenseCheckIntervalMinutes,
      14 * 24 * 60,
    ),
    scheduleUpdatedAt: Timestamp.now(),
  });
}

/** Batch-set license re-check interval on many activations (chunks of 400). */
export async function setActivationsLicenseInterval(
  ids: string[],
  licenseCheckIntervalMinutes: number,
): Promise<number> {
  const unique = [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
  const minutes = normalizeLicenseCheckIntervalMinutes(
    licenseCheckIntervalMinutes,
    14 * 24 * 60,
  );
  const chunkSize = 400;
  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const id of chunk) {
      batch.update(doc(db, "pc_activations", id), {
        licenseCheckIntervalMinutes: minutes,
        scheduleUpdatedAt: Timestamp.now(),
      });
    }
    await batch.commit();
  }
  return unique.length;
}

export async function deleteActivation(id: string): Promise<void> {
  await deleteDoc(doc(db, "pc_activations", id));
}

async function postFunction<T extends { ok?: boolean; error?: string }>(
  name: string,
  body: Record<string, unknown>,
): Promise<T> {
  const res = await fetch(`${FUNCTIONS_BASE}/${name}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  let data: T;
  try {
    data = (await res.json()) as T;
  } catch {
    throw new Error(`Cloud Function ${name} returned a non-JSON response.`);
  }
  return data;
}

/** Request a one-month trial phrase. The code must be used to download within 5 minutes. */
export async function requestTrialPhrase(appId: string): Promise<
  | { ok: true; phraseCode: string; expiresAt: string; expiresInSeconds: number }
  | { ok: false; error: string }
> {
  if (!appId) return { ok: false, error: "Missing app." };
  try {
    const data = await postFunction<{
      ok?: boolean;
      error?: string;
      phraseCode?: string;
      expiresAt?: string;
      expiresInSeconds?: number;
    }>("requestTrialPhrase", { appId });
    if (!data.ok || !data.phraseCode) {
      return { ok: false, error: data.error || "Could not create a trial phrase." };
    }
    const expiresInSeconds = Math.max(1, Math.floor(Number(data.expiresInSeconds) || 300));
    return {
      ok: true,
      phraseCode: normalizePhrase(data.phraseCode),
      expiresAt: String(data.expiresAt || new Date(Date.now() + expiresInSeconds * 1000).toISOString()),
      expiresInSeconds,
    };
  } catch {
    return { ok: false, error: "Could not reach the download service. Try again." };
  }
}

/**
 * Step 1: verify phrase and hold a seat (Cloud Function / Admin SDK).
 * Does NOT count toward downloadCount yet.
 */
export async function beginPhraseDownload(rawCode: string, appId: string): Promise<
  | { ok: true; downloadUrl: string; reservationId: string; phraseCode: string }
  | { ok: false; error: string }
> {
  const code = normalizePhrase(rawCode);
  if (!code) return { ok: false, error: "Enter a download phrase." };

  try {
    const data = await postFunction<{
      ok?: boolean;
      error?: string;
      downloadUrl?: string;
      windowsDownloadUrl?: string;
      reservationId?: string;
      phraseCode?: string;
    }>("beginPhraseDownload", {
      phraseCode: code,
      appId,
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "",
    });
    if (!data.ok) {
      return { ok: false, error: data.error || "Could not start download." };
    }
    const downloadUrl = String(data.downloadUrl || data.windowsDownloadUrl || "").trim();
    if (!downloadUrl || !/^https:\/\//i.test(downloadUrl)) {
      return { ok: false, error: "The installer is not available for download yet." };
    }
    if (/github\.io\/.+\/downloads\//i.test(downloadUrl) || /\/downloads\/.+\.exe/i.test(downloadUrl)) {
      return { ok: false, error: "The installer is not available for download yet." };
    }
    if (!data.reservationId) {
      return { ok: false, error: "Could not start download." };
    }
    return {
      ok: true,
      downloadUrl,
      reservationId: data.reservationId,
      phraseCode: data.phraseCode || code,
    };
  } catch {
    return { ok: false, error: "Could not reach the download service. Try again." };
  }
}

/**
 * Step 2: installer bytes were fetched successfully — now count the seat.
 */
export async function confirmPhraseDownload(reservationId: string): Promise<
  | {
      ok: true;
      downloadId: string;
      phraseCode: string;
      trial?: boolean;
      activationToken?: string;
      licenseExpiresAt?: string | null;
      appId?: string;
    }
  | { ok: false; error: string }
> {
  if (!reservationId) return { ok: false, error: "Missing download reservation." };
  try {
    const data = await postFunction<{
      ok?: boolean;
      error?: string;
      downloadId?: string;
      phraseCode?: string;
      trial?: boolean;
      activationToken?: string;
      licenseExpiresAt?: string | null;
      appId?: string;
    }>("confirmPhraseDownload", { reservationId });
    if (!data.ok || !data.downloadId) {
      return { ok: false, error: data.error || "Could not finish download." };
    }
    return {
      ok: true,
      downloadId: data.downloadId,
      phraseCode: data.phraseCode || "",
      trial: data.trial === true,
      activationToken: data.activationToken || "",
      licenseExpiresAt: data.licenseExpiresAt || null,
      appId: data.appId || "",
    };
  } catch {
    return { ok: false, error: "Could not reach the download service. Try again." };
  }
}

export function formatLicensePrice(app: {
  licensePrice?: number;
  licenseCurrency?: string;
}): string {
  const price = Number(app.licensePrice || 0);
  const currency = String(app.licenseCurrency || "ETB").trim() || "ETB";
  if (!Number.isFinite(price) || price <= 0) return "Price on request";
  return `${currency} ${price.toLocaleString()}`;
}

export async function submitLicensePayment(input: {
  name: string;
  email: string;
  phone: string;
  appId: string;
  machineId: string;
  method: string;
  note: string;
  mime: string;
  screenshot: string;
}): Promise<{ ok: true; paymentId: string; message: string } | { ok: false; error: string }> {
  try {
    const data = await postFunction<{
      ok?: boolean;
      error?: string;
      message?: string;
      paymentId?: string;
    }>("submitLicensePayment", input);
    if (!data.ok || !data.paymentId) {
      return { ok: false, error: data.error || "Could not send the payment request." };
    }
    return {
      ok: true,
      paymentId: data.paymentId,
      message:
        data.message ||
        "Payment screenshot received. After we confirm it, your phrase will appear here.",
    };
  } catch {
    return { ok: false, error: "Could not reach the payment service. Try again." };
  }
}

export async function getLicensePaymentStatus(
  paymentId: string,
  email: string,
): Promise<
  | { ok: true; status: string; phraseCode?: string; rejectReason?: string; emailSent?: boolean }
  | { ok: false; error: string }
> {
  try {
    const data = await postFunction<{
      ok?: boolean;
      error?: string;
      status?: string;
      phraseCode?: string;
      rejectReason?: string;
      emailSent?: boolean;
    }>("getLicensePaymentStatus", { paymentId, email });
    if (!data.ok || !data.status) {
      return { ok: false, error: data.error || "Could not check payment status." };
    }
    return {
      ok: true,
      status: data.status,
      phraseCode: data.phraseCode ? normalizePhrase(data.phraseCode) : undefined,
      rejectReason: data.rejectReason,
      emailSent: data.emailSent === true,
    };
  } catch {
    return { ok: false, error: "Could not reach the payment service. Try again." };
  }
}

export async function listLicensePayments(): Promise<LicensePayment[]> {
  const snap = await getDocs(collection(db, "license_payments"));
  return snap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || ""),
        email: String(data.email || ""),
        phone: String(data.phone || ""),
        appId: String(data.appId || "landplot-mapper"),
        machineId: String(data.machineId || ""),
        method: String(data.method || ""),
        note: String(data.note || ""),
        storagePath: String(data.storagePath || ""),
        status: String(data.status || "pending"),
        phraseCode: String(data.phraseCode || ""),
        rejectReason: String(data.rejectReason || ""),
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || String(data.createdAt || ""),
      } satisfies LicensePayment;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

async function postAdminFunction<T extends { ok?: boolean; error?: string }>(
  name: string,
  body: Record<string, unknown>,
): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error("Admin sign-in required.");
  const token = await user.getIdToken();
  const res = await fetch(`${FUNCTIONS_BASE}/${name}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  let data: T;
  try {
    data = (await res.json()) as T;
  } catch {
    throw new Error(`Cloud Function ${name} returned a non-JSON response.`);
  }
  return data;
}

export async function approveLicensePayment(
  paymentId: string,
): Promise<{ ok: true; phraseCode: string } | { ok: false; error: string }> {
  try {
    const data = await postAdminFunction<{
      ok?: boolean;
      error?: string;
      phraseCode?: string;
    }>("approveLicensePayment", { paymentId });
    if (!data.ok || !data.phraseCode) {
      return { ok: false, error: data.error || "Could not approve that payment." };
    }
    return { ok: true, phraseCode: normalizePhrase(data.phraseCode) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Could not approve that payment." };
  }
}

export async function rejectLicensePayment(
  paymentId: string,
  reason = "",
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const data = await postAdminFunction<{ ok?: boolean; error?: string }>(
      "rejectLicensePayment",
      { paymentId, reason },
    );
    if (!data.ok) {
      return { ok: false, error: data.error || "Could not reject that payment." };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Could not reject that payment." };
  }
}

export async function removeLicenseReceipt(
  paymentId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const data = await postAdminFunction<{ ok?: boolean; error?: string }>(
      "removeLicenseReceipt",
      { paymentId },
    );
    if (!data.ok) {
      return { ok: false, error: data.error || "Could not remove that receipt." };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Could not remove that receipt." };
  }
}

/** Cancel a held seat when the browser could not finish downloading the file. */
export async function cancelPhraseDownload(reservationId: string): Promise<void> {
  if (!reservationId) return;
  try {
    await postFunction("cancelPhraseDownload", { reservationId });
  } catch {
    /* ignore */
  }
}
