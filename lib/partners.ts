import { doc, getDoc, setDoc, Timestamp } from "firebase/firestore";
import { db } from "./firebase";
import { resolveMediaUrl } from "./paths";

export type PartnerLogo = {
  id: string;
  name: string;
  logo: string;
};

export type PartnersContent = {
  eyebrow: string;
  title: string;
  /** Tile width in px (home marquee). */
  tileWidth: number;
  /** Tile height in px (home marquee). */
  tileHeight: number;
  /** Full-loop duration in seconds (lower = faster). */
  speedSeconds: number;
  logos: PartnerLogo[];
};

export const defaultPartners: PartnersContent = {
  eyebrow: "Partners",
  title: "Companies we work alongside",
  tileWidth: 180,
  tileHeight: 180,
  speedSeconds: 42,
  logos: [
    { id: "nova-grid", name: "Nova Grid", logo: "/partners/logo-1.webp" },
    { id: "orbit-labs", name: "Orbit Labs", logo: "/partners/logo-2.webp" },
    { id: "ribbon-soft", name: "Ribbon Soft", logo: "/partners/logo-3.webp" },
    { id: "field-pin", name: "Field Pin", logo: "/partners/logo-4.webp" },
    { id: "shield-rise", name: "Shield Rise", logo: "/partners/logo-5.webp" },
    { id: "node-arc", name: "Node Arc", logo: "/partners/logo-6.webp" },
  ],
};

export function clampPartnerSize(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(64, Math.min(420, Math.round(n)));
}

export function clampPartnerSpeed(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(8, Math.min(120, Math.round(n)));
}

function mapLogo(item: unknown): PartnerLogo | null {
  if (!item || typeof item !== "object") return null;
  const row = item as { id?: string; name?: string; logo?: string };
  const logo = row.logo ? resolveMediaUrl(String(row.logo)) : "";
  if (!logo) return null;
  return {
    id: String(row.id || `partner-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
    name: String(row.name || "Partner").trim() || "Partner",
    logo,
  };
}

export function getDefaultPartners(): PartnersContent {
  return {
    ...defaultPartners,
    logos: defaultPartners.logos.map((p) => ({
      ...p,
      logo: resolveMediaUrl(p.logo),
    })),
  };
}

function mapPartners(data: Record<string, unknown> | undefined): PartnersContent {
  if (!data) return getDefaultPartners();
  const logosRaw = Array.isArray(data.logos) ? data.logos : [];
  const logos = logosRaw
    .map((item) => mapLogo(item))
    .filter((p): p is PartnerLogo => !!p);
  return {
    eyebrow: String(data.eyebrow || defaultPartners.eyebrow),
    title: String(data.title || defaultPartners.title),
    tileWidth: clampPartnerSize(data.tileWidth, defaultPartners.tileWidth),
    tileHeight: clampPartnerSize(data.tileHeight, defaultPartners.tileHeight),
    speedSeconds: clampPartnerSpeed(data.speedSeconds, defaultPartners.speedSeconds),
    logos: logos.length ? logos : getDefaultPartners().logos,
  };
}

export async function loadPartnersContent(): Promise<PartnersContent> {
  try {
    const snap = await getDoc(doc(db, "site_content", "partners"));
    if (!snap.exists()) return getDefaultPartners();
    return mapPartners(snap.data() as Record<string, unknown>);
  } catch {
    return getDefaultPartners();
  }
}

export async function savePartnersContent(content: PartnersContent): Promise<void> {
  await setDoc(
    doc(db, "site_content", "partners"),
    {
      eyebrow: content.eyebrow.trim() || defaultPartners.eyebrow,
      title: content.title.trim() || defaultPartners.title,
      tileWidth: clampPartnerSize(content.tileWidth, defaultPartners.tileWidth),
      tileHeight: clampPartnerSize(content.tileHeight, defaultPartners.tileHeight),
      speedSeconds: clampPartnerSpeed(content.speedSeconds, defaultPartners.speedSeconds),
      logos: content.logos
        .map((p) => ({
          id: p.id || `partner-${Date.now()}`,
          name: (p.name || "").trim() || "Partner",
          logo: (p.logo || "").trim(),
        }))
        .filter((p) => !!p.logo),
      updatedAt: Timestamp.now(),
    },
    { merge: true },
  );
}
