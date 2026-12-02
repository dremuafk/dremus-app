import { doc, getDoc, setDoc, Timestamp, deleteField } from "firebase/firestore";
import { CONTACT_EMAIL, CONTACT_PHONE, CONTACT_TELEGRAM } from "./apps";
import { db } from "./firebase";
import { resolveMediaUrl } from "./paths";

/** Normalize a Telegram handle to `@name` (empty if blank). */
export function normalizeTelegramHandle(value: unknown, fallback = ""): string {
  const raw = String(value ?? "").trim();
  if (!raw) return fallback;
  const withoutUrl = raw
    .replace(/^https?:\/\/(t\.me|telegram\.me)\//i, "")
    .replace(/^@/, "")
    .trim();
  if (!withoutUrl) return fallback;
  return `@${withoutUrl}`;
}

/** Public Telegram profile URL from a handle or t.me link. */
export function telegramProfileUrl(handle: string): string {
  const normalized = normalizeTelegramHandle(handle);
  if (!normalized) return "";
  return `https://t.me/${normalized.slice(1)}`;
}

export type AboutPhoto = {
  url: string;
  alt: string;
};

export type AboutContent = {
  eyebrow: string;
  title: string;
  subtitle: string;
  nameLabel: string;
  headline: string;
  paragraphs: string[];
  /** Fixed portrait on the About page (does not slide). */
  profilePhoto?: AboutPhoto | null;
  /** Slideshow photos (same rhythm as the home hero). */
  photos: AboutPhoto[];
  /**
   * How strong the wash over background slides is (0–100).
   * 0 = photos nearly clear; 100 = heavy cover for max text contrast.
   */
  slideOverlay: number;
  email: string;
  phone: string;
  /** Telegram handle, e.g. `@dremu`. */
  telegram: string;
  location: string;
};

/** Clamp overlay to 0–100; default favors clearer slides. */
export function clampSlideOverlay(value: unknown, fallback = 40): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export const defaultAbout: AboutContent = {
  eyebrow: "About",
  title: "About me",
  subtitle: "Apps built in Ethiopia for phones and desktops — clear tools people can actually use.",
  nameLabel: "Murtessa Afework",
  headline: "Independent developer behind Dremu's App.",
  paragraphs: [
    "I build practical software for Android and Windows. Dremu's App is the public home for those products — desktop installers you can download here, and Android apps on Google Play.",
    "Based in Addis Ababa, Ethiopia. This About page will grow with more personal detail later — for now, the apps and how to reach me are what matter most.",
  ],
  profilePhoto: null,
  photos: [],
  slideOverlay: 40,
  email: CONTACT_EMAIL,
  phone: CONTACT_PHONE,
  telegram: CONTACT_TELEGRAM,
  location: "Addis Ababa, Ethiopia",
};

function mapPhoto(item: unknown, fallbackAlt: string): AboutPhoto | null {
  if (!item || typeof item !== "object") return null;
  const row = item as { url?: string; alt?: string };
  const url = row.url ? resolveMediaUrl(String(row.url)) : "";
  if (!url) return null;
  return { url, alt: String(row.alt || fallbackAlt) };
}

function mapAbout(data: Record<string, unknown> | undefined): AboutContent {
  if (!data) return { ...defaultAbout };
  const photosRaw = Array.isArray(data.photos) ? data.photos : [];
  const profile =
    mapPhoto(data.profilePhoto, "Profile photo") ||
    (typeof data.profilePhotoUrl === "string"
      ? mapPhoto({ url: data.profilePhotoUrl, alt: "Profile photo" }, "Profile photo")
      : null);
  return {
    eyebrow: String(data.eyebrow || defaultAbout.eyebrow),
    title: String(data.title || defaultAbout.title),
    subtitle: String(data.subtitle || defaultAbout.subtitle),
    nameLabel: String(data.nameLabel || defaultAbout.nameLabel),
    headline: String(data.headline || defaultAbout.headline),
    paragraphs: Array.isArray(data.paragraphs)
      ? data.paragraphs.map(String).filter((p) => p.trim())
      : [...defaultAbout.paragraphs],
    profilePhoto: profile,
    photos: photosRaw
      .map((item) => mapPhoto(item, "About photo"))
      .filter((p): p is AboutPhoto => !!p),
    slideOverlay: clampSlideOverlay(data.slideOverlay, defaultAbout.slideOverlay),
    email: String(data.email || defaultAbout.email),
    phone: String(data.phone || defaultAbout.phone),
    telegram: normalizeTelegramHandle(data.telegram, defaultAbout.telegram),
    location: String(data.location || defaultAbout.location),
  };
}

export async function loadAboutContent(): Promise<AboutContent> {
  try {
    const snap = await getDoc(doc(db, "site_content", "about"));
    if (!snap.exists()) return { ...defaultAbout, photos: [...defaultAbout.photos] };
    return mapAbout(snap.data() as Record<string, unknown>);
  } catch {
    return { ...defaultAbout, photos: [...defaultAbout.photos] };
  }
}

export async function saveAboutContent(content: AboutContent): Promise<void> {
  const profile = content.profilePhoto?.url?.trim()
    ? { url: content.profilePhoto.url.trim(), alt: content.profilePhoto.alt || "Profile photo" }
    : null;

  await setDoc(
    doc(db, "site_content", "about"),
    {
      eyebrow: content.eyebrow,
      title: content.title,
      subtitle: content.subtitle,
      nameLabel: content.nameLabel,
      headline: content.headline,
      paragraphs: content.paragraphs.filter((p) => p.trim()),
      profilePhoto: profile || deleteField(),
      photos: content.photos
        .map((p) => ({ url: (p.url || "").trim(), alt: p.alt || "About photo" }))
        .filter((p) => !!p.url),
      slideOverlay: clampSlideOverlay(content.slideOverlay, defaultAbout.slideOverlay),
      email: content.email,
      phone: content.phone,
      telegram: normalizeTelegramHandle(content.telegram, ""),
      location: content.location,
      updatedAt: Timestamp.now(),
    },
    { merge: true },
  );
}
