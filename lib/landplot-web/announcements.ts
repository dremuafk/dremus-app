/** Same Firestore announcements inbox the phone and PC apps read. */

import { db } from "@/lib/firebase";

export type WebAnnouncement = {
  id: string;
  title: string;
  body: string;
  type: string;
  sentAt: string;
  read: boolean;
};

const STORAGE_KEY = "landplot-web-announcements-v1";
const DELETED_KEY = "landplot-web-announcements-deleted-v1";
const VERSION_NAME = "1.0.0";
const VERSION_CODE = 9;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadStoredAnnouncements(): WebAnnouncement[] {
  const deleted = new Set(readJson<string[]>(DELETED_KEY, []));
  return readJson<WebAnnouncement[]>(STORAGE_KEY, [])
    .filter((item) => item?.id && !deleted.has(item.id))
    .sort((a, b) => b.sentAt.localeCompare(a.sentAt));
}

export function persistAnnouncements(items: WebAnnouncement[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 50)));
}

export function rememberDeletedAnnouncement(id: string) {
  const deleted = readJson<string[]>(DELETED_KEY, []);
  if (!deleted.includes(id)) deleted.push(id);
  localStorage.setItem(DELETED_KEY, JSON.stringify(deleted.slice(-500)));
}

function versionMatches(data: Record<string, unknown>): boolean {
  const audience = typeof data.audience === "string" ? data.audience : "all";
  const minCode = Number(data.minCode);
  const maxCode = Number(data.maxCode);
  const names = Array.isArray(data.versionNames)
    ? data.versionNames.filter((item): item is string => typeof item === "string")
    : typeof data.versionNames === "string"
      ? data.versionNames.split(",").map((part) => part.trim()).filter(Boolean)
      : [];
  switch (audience) {
    case "below":
      return Number.isFinite(maxCode) && VERSION_CODE <= maxCode;
    case "above":
      return Number.isFinite(minCode) && VERSION_CODE >= minCode;
    case "range":
      return (
        Number.isFinite(minCode) &&
        Number.isFinite(maxCode) &&
        VERSION_CODE >= minCode &&
        VERSION_CODE <= maxCode
      );
    case "only":
      return names.includes(VERSION_NAME);
    default:
      return true;
  }
}

function sentAtOf(value: unknown): string {
  if (value && typeof value === "object" && "toDate" in value) {
    const date = (value as { toDate: () => Date }).toDate();
    if (date instanceof Date && !Number.isNaN(date.getTime())) {
      return date.toISOString();
    }
  }
  if (typeof value === "string" && value) return value;
  return new Date().toISOString();
}

export async function fetchAnnouncements(): Promise<WebAnnouncement[]> {
  const { collection, getDocs, limit, query } = await import("firebase/firestore");
  const snap = await getDocs(query(collection(db, "announcements"), limit(40)));
  const incoming: WebAnnouncement[] = [];
  snap.forEach((docSnap) => {
    const data = docSnap.data() as Record<string, unknown>;
    const title = data.title;
    const body = data.body;
    if (typeof title !== "string" || typeof body !== "string") return;
    if (!versionMatches(data)) return;
    const type =
      typeof data.type === "string" && data.type.trim()
        ? data.type.trim()
        : "General";
    incoming.push({
      id: docSnap.id,
      title,
      body,
      type,
      sentAt: sentAtOf(data.createdAt),
      read: false,
    });
  });
  return incoming;
}

export function mergeAnnouncements(
  stored: WebAnnouncement[],
  incoming: WebAnnouncement[],
): WebAnnouncement[] {
  const deleted = new Set(readJson<string[]>(DELETED_KEY, []));
  const byId = new Map(stored.map((item) => [item.id, item]));
  for (const item of incoming) {
    if (deleted.has(item.id)) continue;
    const previous = byId.get(item.id);
    byId.set(item.id, previous ? { ...item, read: previous.read } : item);
  }
  return [...byId.values()].sort((a, b) => b.sentAt.localeCompare(a.sentAt));
}

export function announcementAccent(type: string): string {
  switch (type.trim().toLowerCase()) {
    case "general":
      return "#2F6FED";
    case "update":
      return "#1F8A4C";
    case "alert":
      return "#D64545";
    case "reminder":
      return "#C47B16";
    default: {
      const shades = ["#2F6FED", "#1F8A4C", "#D64545", "#C47B16", "#6B4FC4"];
      const hash = type
        .toLowerCase()
        .split("")
        .reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
      return shades[hash % shades.length];
    }
  }
}
