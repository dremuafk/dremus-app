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

export type TeamMember = {
  id: string;
  name: string;
  title: string;
  description: string;
  photoUrl: string;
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
  /** Horizontal Our Team cards on the About page. */
  team: TeamMember[];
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

/** Bump when shipping a new packaged About story/imagery so older Firestore drafts refresh. */
export const ABOUT_CONTENT_VERSION = 4;

export const defaultAbout: AboutContent = {
  eyebrow: "About",
  title: "About us",
  subtitle:
    "Practical software for phones, desktops, and the web — built in Ethiopia for people who need clear, dependable tools.",
  nameLabel: "Dremu's App",
  headline: "A software studio focused on useful products people can trust.",
  paragraphs: [
    "Dremu's App is a software studio based in Ethiopia. We combine strong local understanding with modern engineering practices to design and ship practical applications for individuals, businesses, and field teams — on Android, Windows, and the web.",
    "Our work spans product design, development, and ongoing release support. We care about clarity, reliability, and honest delivery, so clients and users can make decisions with confidence whether they are mapping land, building a CV, or adopting a new workflow.",
    "At Dremu's App, advanced methods meet a client-focused approach: every product is built to be dependable, data-aware, and tailored to real objectives — from daily productivity to professional compliance and growth.",
    "By holding high standards and staying close to how people actually work, Dremu's App continues to serve public and private users across Ethiopia with software they can trust.",
  ],
  profilePhoto: {
    url: "/about/profile.webp",
    alt: "Dremu's App studio workspace",
  },
  photos: [
    { url: "/about/slide-1.webp", alt: "Software development office" },
    { url: "/about/slide-2.webp", alt: "Team collaborating in the studio" },
    { url: "/about/slide-3.webp", alt: "Evening view of the product workspace" },
  ],
  team: [
    {
      id: "member-1",
      name: "Murtessa Afework",
      title: "Founder & Lead Engineer",
      description:
        "Guides product direction and builds the core Android, Windows, and web releases that ship on Dremu's App.",
      photoUrl: "/about/team/member-1.webp",
    },
    {
      id: "member-2",
      name: "Sara Bekele",
      title: "Product Designer",
      description:
        "Shapes clear interfaces and flows so field tools and everyday apps feel simple under real use.",
      photoUrl: "/about/team/member-2.webp",
    },
    {
      id: "member-3",
      name: "Yonas Haile",
      title: "Delivery Lead",
      description:
        "Keeps releases on track — packaging, store updates, and support so clients get dependable handoffs.",
      photoUrl: "/about/team/member-3.webp",
    },
    {
      id: "member-4",
      name: "Hanna Tadesse",
      title: "Quality Engineer",
      description:
        "Tests installs, edge cases, and regressions so each build is stable before it reaches users.",
      photoUrl: "/about/team/member-4.webp",
    },
  ],
  slideOverlay: 42,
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

function mapTeamMember(item: unknown): TeamMember | null {
  if (!item || typeof item !== "object") return null;
  const row = item as {
    id?: string;
    name?: string;
    title?: string;
    description?: string;
    photoUrl?: string;
  };
  const name = String(row.name || "").trim();
  if (!name) return null;
  return {
    id: String(row.id || `member-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
    name,
    title: String(row.title || "").trim(),
    description: String(row.description || "").trim(),
    photoUrl: row.photoUrl ? resolveMediaUrl(String(row.photoUrl)) : "",
  };
}

function mapAbout(data: Record<string, unknown> | undefined): AboutContent {
  if (!data) return getDefaultAbout();
  const photosRaw = Array.isArray(data.photos) ? data.photos : [];
  const teamRaw = Array.isArray(data.team) ? data.team : [];
  const profile =
    mapPhoto(data.profilePhoto, "Profile photo") ||
    (typeof data.profilePhotoUrl === "string"
      ? mapPhoto({ url: data.profilePhotoUrl, alt: "Profile photo" }, "Profile photo")
      : null);
  const team = teamRaw
    .map((item) => mapTeamMember(item))
    .filter((m): m is TeamMember => !!m);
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
    team: team.length ? team : getDefaultAbout().team,
    slideOverlay: clampSlideOverlay(data.slideOverlay, defaultAbout.slideOverlay),
    email: String(data.email || defaultAbout.email),
    phone: String(data.phone || defaultAbout.phone),
    telegram: normalizeTelegramHandle(data.telegram, defaultAbout.telegram),
    location: String(data.location || defaultAbout.location),
  };
}

/** Defaults with media URLs resolved for the current basePath. */
export function getDefaultAbout(): AboutContent {
  return {
    ...defaultAbout,
    profilePhoto: defaultAbout.profilePhoto
      ? {
          url: resolveMediaUrl(defaultAbout.profilePhoto.url),
          alt: defaultAbout.profilePhoto.alt,
        }
      : null,
    photos: defaultAbout.photos.map((p) => ({
      url: resolveMediaUrl(p.url),
      alt: p.alt,
    })),
    team: defaultAbout.team.map((m) => ({
      ...m,
      photoUrl: resolveMediaUrl(m.photoUrl),
    })),
    paragraphs: [...defaultAbout.paragraphs],
  };
}

let aboutInflight: Promise<AboutContent> | null = null;
let aboutCache: AboutContent | null = null;

export async function loadAboutContent(): Promise<AboutContent> {
  if (aboutCache) return aboutCache;
  if (aboutInflight) return aboutInflight;

  aboutInflight = (async () => {
    try {
      const snap = await getDoc(doc(db, "site_content", "about"));
      if (!snap.exists()) return getDefaultAbout();

      const data = snap.data() as Record<string, unknown>;
      const mapped = mapAbout(data);
      const version =
        typeof data.contentVersion === "number" ? data.contentVersion : 0;

      // Older personal drafts keep contact details; refresh story + imagery from the packaged studio pack.
      if (version < ABOUT_CONTENT_VERSION) {
        const fresh = getDefaultAbout();
        return {
          ...fresh,
          email: mapped.email,
          phone: mapped.phone,
          telegram: mapped.telegram,
          location: mapped.location,
          slideOverlay: mapped.slideOverlay,
        };
      }

      return mapped;
    } catch {
      return getDefaultAbout();
    }
  })()
    .then((content) => {
      aboutCache = content;
      return content;
    })
    .finally(() => {
      aboutInflight = null;
    });

  return aboutInflight;
}

export async function saveAboutContent(content: AboutContent): Promise<void> {
  aboutCache = null;
  const profile = content.profilePhoto?.url?.trim()
    ? { url: content.profilePhoto.url.trim(), alt: content.profilePhoto.alt || "Studio photo" }
    : null;

  await setDoc(
    doc(db, "site_content", "about"),
    {
      contentVersion: ABOUT_CONTENT_VERSION,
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
      team: content.team
        .map((m) => ({
          id: m.id || `member-${Date.now()}`,
          name: (m.name || "").trim(),
          title: (m.title || "").trim(),
          description: (m.description || "").trim(),
          photoUrl: (m.photoUrl || "").trim(),
        }))
        .filter((m) => !!m.name),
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
