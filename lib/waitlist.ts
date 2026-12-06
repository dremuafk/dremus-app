import {
  collection,
  doc,
  getDocs,
  increment,
  serverTimestamp,
  setDoc,
  type DocumentData,
} from "firebase/firestore";
import { db } from "./firebase";

export type InterestChoice = "waiting" | "interested" | "not_now";

export type AppInterestCounts = {
  appId: string;
  waiting: number;
  interested: number;
  notNow: number;
  total: number;
  updatedAt?: string;
};

const CHOICES: InterestChoice[] = ["waiting", "interested", "not_now"];

function storageKey(appId: string) {
  return `dremu-app-interest:${appId}`;
}

export function getLocalInterestChoice(appId: string): InterestChoice | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKey(appId));
    if (raw && CHOICES.includes(raw as InterestChoice)) {
      return raw as InterestChoice;
    }
  } catch {
    /* private mode */
  }
  return null;
}

function rememberLocalInterest(appId: string, choice: InterestChoice) {
  try {
    window.localStorage.setItem(storageKey(appId), choice);
  } catch {
    /* ignore */
  }
}

function clientKey(): string {
  try {
    const existing = window.localStorage.getItem("dremu-interest-client");
    if (existing && existing.length >= 8) return existing;
    const next =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `c-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem("dremu-interest-client", next);
    return next;
  } catch {
    return `anon-${Date.now()}`;
  }
}

/** Public: record one interest tap. Counts stay admin-only in Firestore. */
export async function registerAppInterest(
  appId: string,
  choice: InterestChoice,
): Promise<void> {
  const id = appId.trim();
  if (!id || !CHOICES.includes(choice)) {
    throw new Error("Invalid interest choice.");
  }
  if (getLocalInterestChoice(id)) return;

  const key = clientKey();
  const voteId = `${id}_${key}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
  const field =
    choice === "waiting"
      ? "waiting"
      : choice === "interested"
        ? "interested"
        : "notNow";

  await setDoc(doc(db, "app_interest_votes", voteId), {
    appId: id,
    choice,
    clientKey: key,
    at: serverTimestamp(),
  });

  await setDoc(
    doc(db, "app_interest", id),
    {
      [field]: increment(1),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  rememberLocalInterest(id, choice);
}

function mapCounts(appId: string, data: DocumentData | undefined): AppInterestCounts {
  const waiting = Number(data?.waiting || 0) || 0;
  const interested = Number(data?.interested || 0) || 0;
  const notNow = Number(data?.notNow || 0) || 0;
  return {
    appId,
    waiting,
    interested,
    notNow,
    total: waiting + interested + notNow,
    updatedAt: data?.updatedAt?.toDate?.()?.toISOString?.() || undefined,
  };
}

/** Admin only (Firestore rules). */
export async function loadAppInterestCounts(): Promise<AppInterestCounts[]> {
  const snap = await getDocs(collection(db, "app_interest"));
  return snap.docs
    .map((d) => mapCounts(d.id, d.data()))
    .sort((a, b) => b.total - a.total || a.appId.localeCompare(b.appId));
}
