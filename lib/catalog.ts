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
import { db } from "./firebase";
import { apps as staticApps, type AppItem } from "./apps";
import { resolveMediaUrl, resolvePublicUrl } from "./paths";

export type SiteApp = AppItem & {
  visible: boolean;
  downloadsPaused: boolean;
  requiresPhrase: boolean;
  /** Listed publicly but downloads are disabled with an in-progress notice. */
  inProgress: boolean;
  sortOrder: number;
  updatedAt?: string;
};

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
    windowsDownloadUrl: data.windowsDownloadUrl
      ? resolvePublicUrl(String(data.windowsDownloadUrl))
      : undefined,
    playStoreUrl: data.playStoreUrl ? String(data.playStoreUrl) : undefined,
    accent: String(data.accent || "#3d7ea6"),
    icon: data.icon ? resolveMediaUrl(String(data.icon)) || undefined : undefined,
    cover: data.cover ? resolveMediaUrl(String(data.cover)) || undefined : undefined,
    screenshots,
    gallery,
    features: Array.isArray(data.features) ? data.features.map(String) : [],
    notes: Array.isArray(data.notes) ? data.notes.map(String).filter((n) => n.trim()) : [],
    promoVideos: mapVideos(data.promoVideos),
    extraLinks: mapLinks(data.extraLinks),
    visible: data.visible !== false,
    downloadsPaused: data.downloadsPaused === true,
    inProgress: data.inProgress === true,
    // LandPlot Mapper Windows builds always need an admin phrase seat.
    requiresPhrase: id === "landplot-mapper" ? true : data.requiresPhrase === true,
    sortOrder: typeof data.sortOrder === "number" ? data.sortOrder : 0,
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
  return {
    ...remote,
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
export async function loadPublicApps(): Promise<SiteApp[]> {
  const local = staticAsSiteApps();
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
    if (existing.exists()) continue;
    await setDoc(ref, {
      ...app,
      visible: true,
      downloadsPaused: false,
      inProgress: app.id === "building-boq",
      requiresPhrase: app.id === "landplot-mapper",
      sortOrder: i,
      updatedAt: Timestamp.now(),
    });
  }
}

export async function saveSiteApp(app: SiteApp): Promise<void> {
  const { id, updatedAt: _u, ...rest } = app;
  const optionalUrl = (value?: string) => {
    const trimmed = value?.trim() || "";
    return trimmed ? trimmed : deleteField();
  };
  const payload: Record<string, unknown> = {
    name: rest.name,
    tagline: rest.tagline || "",
    description: rest.description || "",
    version: rest.version || "",
    category: rest.category || "Apps",
    platforms: rest.platforms || [],
    accent: rest.accent || "#3d7ea6",
    windowsDownloadUrl: optionalUrl(rest.windowsDownloadUrl),
    playStoreUrl: optionalUrl(rest.playStoreUrl),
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
    visible: rest.visible !== false,
    downloadsPaused: !!rest.downloadsPaused,
    inProgress: !!rest.inProgress,
    requiresPhrase: id === "landplot-mapper" ? true : !!rest.requiresPhrase,
    sortOrder: typeof rest.sortOrder === "number" ? rest.sortOrder : 0,
    updatedAt: Timestamp.now(),
  };
  await setDoc(doc(db, "site_apps", id), payload, { merge: true });
}

export async function deleteSiteApp(id: string): Promise<void> {
  await deleteDoc(doc(db, "site_apps", id));
}

/** Persist catalog order. Index in the array becomes sortOrder on the site / home page. */
export async function saveAppsOrder(orderedIds: string[]): Promise<void> {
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

export async function listActivations(limitCount = 100) {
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
    };
  });
}

export async function revokeActivation(id: string, revoked = true): Promise<void> {
  await updateDoc(doc(db, "pc_activations", id), {
    revoked,
    revokedAt: Timestamp.now(),
  });
}

export async function deleteActivation(id: string): Promise<void> {
  await deleteDoc(doc(db, "pc_activations", id));
}

/** How long a hold lasts if the browser never confirms or cancels. */
const RESERVATION_TTL_MS = 5 * 60 * 1000;
/** Abandoned holds older than this are cleared so a phrase is not falsely “used”. */
const RESERVATION_STALE_MS = 90 * 1000;

async function resolveWindowsDownloadUrl(appId: string): Promise<
  { ok: true; downloadUrl: string } | { ok: false; error: string }
> {
  const fallbackPath = "/downloads/LandPlotMapper-Setup-1.0.0.exe";
  const appRef = doc(db, "site_apps", appId);
  const appSnap = await getDoc(appRef);
  if (appSnap.exists()) {
    const appData = appSnap.data();
    if (appData.downloadsPaused === true) {
      return { ok: false, error: "Downloads for this app are paused." };
    }
    if (appData.visible === false) {
      return { ok: false, error: "This app is not available." };
    }
    return {
      ok: true,
      downloadUrl: resolvePublicUrl(
        appData.windowsDownloadUrl ? String(appData.windowsDownloadUrl) : undefined,
        fallbackPath,
      ),
    };
  }
  const fallback = staticApps.find((a) => a.id === appId);
  return {
    ok: true,
    downloadUrl: resolvePublicUrl(fallback?.windowsDownloadUrl, fallbackPath),
  };
}

/** Drop expired / abandoned holds so a failed attempt does not fake “already used”. */
async function releaseStaleReservations(phraseCode: string): Promise<void> {
  const snap = await getDocs(collection(db, "download_reservations"));
  const now = Date.now();
  await Promise.all(
    snap.docs
      .filter((d) => {
        const data = d.data();
        if (String(data.phraseCode || "") !== phraseCode) return false;
        const exp = data.expiresAt?.toDate?.()?.getTime?.() ?? 0;
        const created = data.createdAt?.toDate?.()?.getTime?.() ?? 0;
        const expired = !exp || exp < now;
        const stale = !created || now - created >= RESERVATION_STALE_MS;
        return expired || stale;
      })
      .map((d) => deleteDoc(d.ref)),
  );
}

/** Clear every hold for a phrase (used when no seat has been confirmed yet). */
async function releaseAllReservations(phraseCode: string): Promise<void> {
  const snap = await getDocs(collection(db, "download_reservations"));
  await Promise.all(
    snap.docs
      .filter((d) => String(d.data().phraseCode || "") === phraseCode)
      .map((d) => deleteDoc(d.ref)),
  );
}

async function countActiveReservations(phraseCode: string): Promise<number> {
  const snap = await getDocs(collection(db, "download_reservations"));
  const now = Date.now();
  return snap.docs.filter((d) => {
    const data = d.data();
    if (String(data.phraseCode || "") !== phraseCode) return false;
    const exp = data.expiresAt?.toDate?.()?.getTime?.() ?? 0;
    const created = data.createdAt?.toDate?.()?.getTime?.() ?? 0;
    if (!exp || exp < now) return false;
    if (created && now - created >= RESERVATION_STALE_MS) return false;
    return true;
  }).length;
}

/**
 * Step 1: verify phrase and hold a seat. Does NOT count toward downloadCount yet.
 */
export async function beginPhraseDownload(rawCode: string, appId: string): Promise<
  | { ok: true; downloadUrl: string; reservationId: string; phraseCode: string }
  | { ok: false; error: string }
> {
  const code = normalizePhrase(rawCode);
  if (!code) return { ok: false, error: "Enter a download phrase." };

  const phraseRef = doc(db, "download_phrases", code);
  const phraseSnap = await getDoc(phraseRef);
  if (!phraseSnap.exists()) {
    return { ok: false, error: "That phrase was not found." };
  }
  const phrase = phraseSnap.data();
  if (phrase.active === false) {
    return { ok: false, error: "That phrase is turned off." };
  }
  if (String(phrase.appId || "") !== appId) {
    return { ok: false, error: "That phrase is for a different app." };
  }

  await releaseStaleReservations(code);

  const maxDownloads = Number(phrase.maxDownloads || 0);
  const downloadCount = Number(phrase.downloadCount || 0);

  // If the phrase still has seats left, drop abandoned holds so a prior failed
  // attempt cannot look “used” in the download dialog while admin still says unused.
  if (downloadCount < maxDownloads) {
    await releaseAllReservations(code);
  }

  const held = await countActiveReservations(code);
  if (downloadCount + held >= maxDownloads) {
    return {
      ok: false,
      error:
        maxDownloads <= 1
          ? "This phrase has already been used."
          : "This phrase has no downloads left.",
    };
  }

  const urlResult = await resolveWindowsDownloadUrl(appId);
  if (!urlResult.ok) return urlResult;

  let ip = "unknown";
  try {
    const res = await fetch("https://api.ipify.org?format=json");
    const json = (await res.json()) as { ip?: string };
    if (json.ip) ip = json.ip;
  } catch {
    /* ignore */
  }

  const reservationId = `r-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const expiresAt = Timestamp.fromDate(new Date(Date.now() + RESERVATION_TTL_MS));
  await setDoc(doc(db, "download_reservations", reservationId), {
    phraseId: code,
    phraseCode: code,
    appId,
    ip,
    userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "",
    createdAt: Timestamp.now(),
    expiresAt,
  });

  return {
    ok: true,
    downloadUrl: urlResult.downloadUrl,
    reservationId,
    phraseCode: code,
  };
}

/**
 * Step 2: installer bytes were fetched successfully — now count the seat.
 */
export async function confirmPhraseDownload(reservationId: string): Promise<
  { ok: true; downloadId: string; phraseCode: string } | { ok: false; error: string }
> {
  if (!reservationId) return { ok: false, error: "Missing download reservation." };
  const reservationRef = doc(db, "download_reservations", reservationId);
  const reservationSnap = await getDoc(reservationRef);
  if (!reservationSnap.exists()) {
    return { ok: false, error: "Download reservation expired. Try the phrase again." };
  }
  const reservation = reservationSnap.data();
  const exp = reservation.expiresAt?.toDate?.()?.getTime?.() ?? 0;
  if (exp && exp < Date.now()) {
    await deleteDoc(reservationRef);
    return { ok: false, error: "Download reservation expired. Try the phrase again." };
  }

  const code = String(reservation.phraseCode || "");
  const appId = String(reservation.appId || "");
  const phraseRef = doc(db, "download_phrases", code);
  const phraseSnap = await getDoc(phraseRef);
  if (!phraseSnap.exists()) {
    await deleteDoc(reservationRef);
    return { ok: false, error: "That phrase was not found." };
  }
  const phrase = phraseSnap.data();
  const maxDownloads = Number(phrase.maxDownloads || 0);
  const downloadCount = Number(phrase.downloadCount || 0);
  if (downloadCount >= maxDownloads) {
    await deleteDoc(reservationRef);
    return { ok: false, error: "This phrase has no downloads left." };
  }

  const downloadId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  await setDoc(doc(db, "download_events", downloadId), {
    phraseId: code,
    phraseCode: code,
    appId,
    ip: String(reservation.ip || "unknown"),
    userAgent: String(reservation.userAgent || ""),
    at: Timestamp.now(),
    activated: false,
    revoked: false,
    reservationId,
  });

  const nextCount = downloadCount + 1;
  const exhausted = nextCount >= maxDownloads;
  await updateDoc(phraseRef, {
    downloadCount: nextCount,
    // One-time / exhausted phrases cannot be reused for another download.
    ...(exhausted ? { active: false } : {}),
    updatedAt: Timestamp.now(),
  });
  await deleteDoc(reservationRef);

  return { ok: true, downloadId, phraseCode: code };
}

/** Cancel a held seat when the browser could not finish downloading the file. */
export async function cancelPhraseDownload(reservationId: string): Promise<void> {
  if (!reservationId) return;
  try {
    await deleteDoc(doc(db, "download_reservations", reservationId));
  } catch {
    /* ignore */
  }
}
