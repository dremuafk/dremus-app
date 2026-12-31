export type Lang = "en" | "am";

export const LANG_KEY = "dremu-lang-v1";

type Dict = Record<string, string>;

const en: Dict = {
  about: "About",
  apps: "Apps",
  guides: "Guides",
  platforms: "Platforms",
  contact: "Get In Touch",
  admin: "Admin",
  adminPanel: "Admin panel",
  privacy: "Privacy",
  terms: "Terms",
  cookies: "Cookies",
  language: "አማርኛ",
  skip: "Skip to content",
  cookieTitle: "Cookies and ads",
  cookieBody:
    "This site uses Google AdSense. The online LandPlot Mapper also shows ads from Adsterra. Those networks may use cookies and similar data. See the privacy policy for details.",
  cookieOk: "OK",
  backTop: "Back to top",
  notFoundTitle: "Page not found",
  notFoundBody: "That address is not on Dremu's App. Try the home page or the apps catalog.",
  home: "Home",
  browseApps: "Browse apps",
};

const am: Dict = {
  about: "ስለ እኛ",
  apps: "መተግበሪያዎች",
  guides: "መመሪያዎች",
  platforms: "መድረኮች",
  contact: "ያግኙን",
  admin: "አስተዳዳሪ",
  adminPanel: "የአስተዳዳሪ ገጽ",
  privacy: "ግላዊነት",
  terms: "ውሎች",
  cookies: "ኩኪዎች",
  language: "English",
  skip: "ወደ ይዘት ዝለል",
  cookieTitle: "ኩኪዎች እና ማስታወቂያዎች",
  cookieBody:
    "ይህ ጣቢያ ሲጠቀሙ ማስታወቂያዎች ይታያሉ። የማስታወቂያ አውታሮች ኩኪዎችን ሊጠቀሙ ይችላሉ። ዝርዝር በግላዊነት ፖሊሲው ላይ አለ።",
  cookieOk: "እሺ",
  backTop: "ወደ ላይ",
  notFoundTitle: "ገጹ አልተገኘም",
  notFoundBody: "ያ አድራሻ በድሬሙ መተግበሪያ ላይ የለም። መነሻ ገጹን ወይም የመተግበሪያ ዝርዝሩን ይሞክሩ።",
  home: "መነሻ",
  browseApps: "መተግበሪያዎችን ይመልከቱ",
};

export function t(lang: Lang, key: keyof typeof en): string {
  const table = lang === "am" ? am : en;
  return table[key] || en[key] || String(key);
}

export function readLang(): Lang {
  if (typeof window === "undefined") return "en";
  try {
    return window.localStorage.getItem(LANG_KEY) === "am" ? "am" : "en";
  } catch {
    return "en";
  }
}

export function writeLang(lang: Lang): void {
  try {
    window.localStorage.setItem(LANG_KEY, lang);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event("dremu-lang"));
}
