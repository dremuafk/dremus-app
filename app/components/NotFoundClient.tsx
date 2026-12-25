"use client";

import Link from "next/link";
import { useLang } from "./LanguageProvider";

export default function NotFoundClient() {
  const { tx } = useLang();
  return (
    <section className="min-h-[70vh] flex flex-col items-center justify-center px-6 pt-32 pb-24 text-[#152238] text-center">
      <p className="text-[12px] tracking-[0.2em] uppercase text-[#152238]/60">404</p>
      <h1 className="mt-3 text-4xl font-medium">{tx("notFoundTitle")}</h1>
      <p className="mt-4 max-w-[42ch] text-[15px] leading-relaxed text-[#152238]/80">
        {tx("notFoundBody")}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-[60px] bg-[#152238] px-6 text-[12px] tracking-[0.15em] uppercase text-[#f4f7fb]"
        >
          {tx("home")}
        </Link>
        <Link
          href="/apps/"
          className="inline-flex h-11 items-center rounded-[60px] border border-[#152238] px-6 text-[12px] tracking-[0.15em] uppercase"
        >
          {tx("apps")}
        </Link>
      </div>
    </section>
  );
}
