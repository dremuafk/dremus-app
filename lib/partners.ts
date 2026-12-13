import { doc, getDoc, setDoc, Timestamp } from "firebase/firestore";
import { db } from "./firebase";
import { resolveMediaUrl } from "./paths";

export type PartnerNameStyle = {
  /** Font size in px (shown under the logo). */
  fontSize: number;
  fontWeight: "400" | "500" | "600" | "700" | "800";
  fontStyle: "normal" | "italic";
  color: string;
  textTransform: "none" | "uppercase" | "capitalize";
};

export type PartnerLogo = {
  id: string;
  name: string;
  logo: string;
  /** When false, the partner stays in admin but is hidden on the home strip. Default true. */
  visible: boolean;
  /** Optional per-partner overrides; missing fields fall back to nameStyleDefaults. */
  nameStyle?: Partial<PartnerNameStyle>;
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
  /** Default name look for all partners (each logo can override). */
  nameStyleDefaults: PartnerNameStyle;
  logos: PartnerLogo[];
};

export const defaultPartnerNameStyle: PartnerNameStyle = {
  fontSize: 13,
  fontWeight: "500",
  fontStyle: "normal",
  color: "#d7e0ea",
  textTransform: "none",
};

/** Layout defaults only. Logos come from Firestore (`site_content/partners`). */
export const defaultPartners: PartnersContent = {
  eyebrow: "Partners",
  title: "Companies we work alongside",
  tileWidth: 180,
  tileHeight: 180,
  speedSeconds: 42,
  nameStyleDefaults: { ...defaultPartnerNameStyle },
  logos: [],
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

export function clampNameFontSize(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(10, Math.min(28, Math.round(n)));
}

function normalizeHexColor(value: unknown, fallback: string): string {
  const raw = String(value || "").trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(raw)) return raw;
  return fallback;
}

function normalizeWeight(value: unknown, fallback: PartnerNameStyle["fontWeight"]): PartnerNameStyle["fontWeight"] {
  const allowed = ["400", "500", "600", "700", "800"] as const;
  const raw = String(value || "");
  return (allowed as readonly string[]).includes(raw)
    ? (raw as PartnerNameStyle["fontWeight"])
    : fallback;
}

function normalizeFontStyle(
  value: unknown,
  fallback: PartnerNameStyle["fontStyle"],
): PartnerNameStyle["fontStyle"] {
  return value === "italic" ? "italic" : value === "normal" ? "normal" : fallback;
}

function normalizeTransform(
  value: unknown,
  fallback: PartnerNameStyle["textTransform"],
): PartnerNameStyle["textTransform"] {
  if (value === "uppercase" || value === "capitalize" || value === "none") return value;
  return fallback;
}

export function mapNameStyle(
  raw: unknown,
  fallback: PartnerNameStyle = defaultPartnerNameStyle,
): PartnerNameStyle {
  const row = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    fontSize: clampNameFontSize(row.fontSize, fallback.fontSize),
    fontWeight: normalizeWeight(row.fontWeight, fallback.fontWeight),
    fontStyle: normalizeFontStyle(row.fontStyle, fallback.fontStyle),
    color: normalizeHexColor(row.color, fallback.color),
    textTransform: normalizeTransform(row.textTransform, fallback.textTransform),
  };
}

/** Merge defaults + optional per-partner overrides for rendering. */
export function resolvePartnerNameStyle(
  defaults: PartnerNameStyle,
  override?: Partial<PartnerNameStyle> | null,
): PartnerNameStyle {
  if (!override) return defaults;
  return mapNameStyle({ ...defaults, ...override }, defaults);
}

function mapLogo(item: unknown): PartnerLogo | null {
  if (!item || typeof item !== "object") return null;
  const row = item as {
    id?: string;
    name?: string;
    logo?: string;
    visible?: unknown;
    nameStyle?: unknown;
  };
  const logo = row.logo ? resolveMediaUrl(String(row.logo)) : "";
  if (!logo) return null;
  const hasStyle = row.nameStyle && typeof row.nameStyle === "object";
  return {
    id: String(row.id || `partner-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
    name: String(row.name || "Partner").trim() || "Partner",
    logo,
    // Missing flag = visible (older Firestore docs before this field existed).
    visible: row.visible !== false,
    ...(hasStyle
      ? { nameStyle: mapNameStyle(row.nameStyle, defaultPartnerNameStyle) }
      : {}),
  };
}

/** Logos that should appear on the public home partners strip. */
export function visiblePartnerLogos(logos: PartnerLogo[]): PartnerLogo[] {
  return logos.filter((p) => p.visible !== false && !!p.logo);
}

export function getDefaultPartners(): PartnersContent {
  return {
    ...defaultPartners,
    nameStyleDefaults: { ...defaultPartnerNameStyle },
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
    nameStyleDefaults: mapNameStyle(
      data.nameStyleDefaults,
      defaultPartnerNameStyle,
    ),
    logos,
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
  const defaults = mapNameStyle(
    content.nameStyleDefaults,
    defaultPartnerNameStyle,
  );
  await setDoc(
    doc(db, "site_content", "partners"),
    {
      eyebrow: content.eyebrow.trim() || defaultPartners.eyebrow,
      title: content.title.trim() || defaultPartners.title,
      tileWidth: clampPartnerSize(content.tileWidth, defaultPartners.tileWidth),
      tileHeight: clampPartnerSize(content.tileHeight, defaultPartners.tileHeight),
      speedSeconds: clampPartnerSpeed(content.speedSeconds, defaultPartners.speedSeconds),
      nameStyleDefaults: defaults,
      logos: content.logos
        .map((p) => ({
          id: p.id || `partner-${Date.now()}`,
          name: (p.name || "").trim() || "Partner",
          logo: (p.logo || "").trim(),
          visible: p.visible !== false,
          ...(p.nameStyle
            ? { nameStyle: mapNameStyle(p.nameStyle, defaults) }
            : {}),
        }))
        .filter((p) => !!p.logo),
      updatedAt: Timestamp.now(),
    },
    { merge: true },
  );
}
