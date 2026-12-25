"use client";

import { useLang } from "./LanguageProvider";

export default function SkipLink() {
  const { tx } = useLang();
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-[#f4f7fb] focus:px-4 focus:py-2 focus:text-[#152238]"
    >
      {tx("skip")}
    </a>
  );
}
