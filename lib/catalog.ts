import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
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
  createdAt: string;
};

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
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || String(data.createdAt || ""),
      } satisfies PhraseCode;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function upsertPhrase(input: {
  id?: string;
  code: string;
  appId: string;
  company: string;
  note: string;
  maxDownloads: number;
  active: boolean;
}): Promise<string> {
  const code = normalizePhrase(input.code);
  // Doc id == code so the public site can get() without listing all phrases.
  const id = code;
  const ref = doc(db, "download_phrases", id);
  const existing = await getDoc(ref);
  await setDoc(
    ref,
    {
      code,
      appId: input.appId,
      company: input.company,
      note: input.note,
      maxDownloads: Math.max(0, Math.floor(input.maxDownloads)),
      active: input.active,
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

export async function deletePhrase(id: string): Promise<void> {
  await deleteDoc(doc(db, "download_phrases", id));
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
      await updateDoc(phraseRef, {
        downloadCount: Math.max(0, count - 1),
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

const RESERVATION_TTL_MS = 30 * 60 * 1000;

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

/** Drop expired hold seats so a failed browser close does not burn the phrase forever. */
async function releaseExpiredReservations(phraseCode: string): Promise<void> {
  const snap = await getDocs(collection(db, "download_reservations"));
  const now = Date.now();
  await Promise.all(
    snap.docs
      .filter((d) => {
        const data = d.data();
        if (String(data.phraseCode || "") !== phraseCode) return false;
        const exp = data.expiresAt?.toDate?.()?.getTime?.() ?? 0;
        return !exp || exp < now;
      })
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
    return exp > now;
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

  await releaseExpiredReservations(code);

  const maxDownloads = Number(phrase.maxDownloads || 0);
  const downloadCount = Number(phrase.downloadCount || 0);
  const held = await countActiveReservations(code);
  if (downloadCount + held >= maxDownloads) {
    return { ok: false, error: "This phrase has no downloads left." };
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

  await updateDoc(phraseRef, {
    downloadCount: downloadCount + 1,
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
