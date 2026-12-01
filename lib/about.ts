import { doc, getDoc, setDoc, Timestamp } from "firebase/firestore";
import { CONTACT_EMAIL, CONTACT_PHONE } from "./apps";
import { db } from "./firebase";
import { resolvePublicUrl } from "./paths";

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
  photos: AboutPhoto[];
  email: string;
  phone: string;
  location: string;
};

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
  photos: [],
  email: CONTACT_EMAIL,
  phone: CONTACT_PHONE,
  location: "Addis Ababa, Ethiopia",
};

function mapAbout(data: Record<string, unknown> | undefined): AboutContent {
  if (!data) return { ...defaultAbout };
  const photosRaw = Array.isArray(data.photos) ? data.photos : [];
  return {
    eyebrow: String(data.eyebrow || defaultAbout.eyebrow),
    title: String(data.title || defaultAbout.title),
    subtitle: String(data.subtitle || defaultAbout.subtitle),
    nameLabel: String(data.nameLabel || defaultAbout.nameLabel),
    headline: String(data.headline || defaultAbout.headline),
    paragraphs: Array.isArray(data.paragraphs)
      ? data.paragraphs.map(String).filter((p) => p.trim())
      : [...defaultAbout.paragraphs],
    photos: photosRaw
      .map((item) => {
        if (!item || typeof item !== "object") return null;
        const row = item as { url?: string; alt?: string };
        const url = row.url ? resolvePublicUrl(String(row.url)) : "";
        if (!url) return null;
        return { url, alt: String(row.alt || "About photo") };
      })
      .filter((p): p is AboutPhoto => !!p),
    email: String(data.email || defaultAbout.email),
    phone: String(data.phone || defaultAbout.phone),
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
  await setDoc(
    doc(db, "site_content", "about"),
    {
      eyebrow: content.eyebrow,
      title: content.title,
      subtitle: content.subtitle,
      nameLabel: content.nameLabel,
      headline: content.headline,
      paragraphs: content.paragraphs.filter((p) => p.trim()),
      photos: content.photos.map((p) => ({ url: p.url, alt: p.alt })),
      email: content.email,
      phone: content.phone,
      location: content.location,
      updatedAt: Timestamp.now(),
    },
    { merge: true },
  );
}
