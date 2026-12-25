"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { readLang, t, writeLang, type Lang } from "@/lib/i18n";

type Ctx = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  tx: (key: Parameters<typeof t>[1]) => string;
};

const LanguageContext = createContext<Ctx>({
  lang: "en",
  setLang: () => {},
  tx: (key) => t("en", key),
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    const apply = () => {
      const next = readLang();
      setLangState(next);
      document.documentElement.lang = next === "am" ? "am" : "en";
    };
    apply();
    window.addEventListener("dremu-lang", apply);
    return () => window.removeEventListener("dremu-lang", apply);
  }, []);

  const setLang = useCallback((next: Lang) => {
    writeLang(next);
    setLangState(next);
    document.documentElement.lang = next === "am" ? "am" : "en";
  }, []);

  const value = useMemo(
    () => ({
      lang,
      setLang,
      tx: (key: Parameters<typeof t>[1]) => t(lang, key),
    }),
    [lang, setLang],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLang() {
  return useContext(LanguageContext);
}
