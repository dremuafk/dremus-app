"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { isCloudflareHost } from "@/lib/mapper-online";
import { useAuth } from "./AuthProvider";
import { useLang } from "./LanguageProvider";

function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const { isAdmin } = useAuth();
  const { lang, setLang, tx } = useLang();
  const pathname = usePathname();
  const isAdminRoute = pathname === "/admin" || pathname.startsWith("/admin/");
  const isHome = pathname === "/" || pathname === "";
  const solid = !isHome || isScrolled;
  const platformsHref = isCloudflareHost() ? "/apps/" : "/#platforms";

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  if (isAdminRoute) return null;

  return (
    <div
      className={`w-full mx-auto lg:grid hidden grid-cols-3 items-center z-50 top-0 transition-all duration-300 fixed px-[30px] ${
        solid
          ? "bg-[#0f1a2a]/92 backdrop-blur-md h-[5vw]"
          : "bg-transparent h-[7vw]"
      }`}
    >
      <nav className="justify-self-start">
        <ul className="flex items-center list-none gap-[8px]">
          <li className="px-[12px]">
            <Link
              href="/about/"
              className="py-[2px] lg:text-[0.75vw] text-[11.5px] font-normal leading-[1.2vw] text-center uppercase text-[#f4f7fb]"
            >
              {tx("about")}
            </Link>
          </li>
          <li className="px-[12px]">
            <Link
              href="/apps/"
              className="py-[2px] lg:text-[0.75vw] text-[11.5px] font-normal leading-[1.2vw] text-center uppercase text-[#f4f7fb]"
            >
              {tx("apps")}
            </Link>
          </li>
          <li className="px-[12px]">
            <Link
              href="/guides/"
              className="py-[2px] lg:text-[0.75vw] text-[11.5px] font-normal leading-[1.2vw] text-center uppercase text-[#f4f7fb]"
            >
              {tx("guides")}
            </Link>
          </li>
          <li className="px-[12px]">
            <Link
              href={platformsHref}
              className="py-[2px] lg:text-[0.75vw] text-[11.5px] font-normal leading-[1.2vw] text-center uppercase text-[#f4f7fb]"
            >
              {tx("platforms")}
            </Link>
          </li>
        </ul>
      </nav>

      <Link href="/#top" className="justify-self-center text-center">
        <span
          className={`font-black tracking-[0.35em] uppercase text-[#f4f7fb] transition-all duration-300 whitespace-nowrap ${
            isScrolled ? "text-[1.05vw]" : "text-[1.45vw]"
          }`}
        >
          Dremu&apos;s App
        </span>
      </Link>

      <nav className="justify-self-end">
        <ul className="flex items-center list-none gap-[8px]">
          <li className="px-[12px]">
            <Link
              href="/contact/"
              className="lg:text-[0.75vw] text-[11.5px] font-normal leading-[1.2vw] text-center uppercase text-[#f4f7fb] whitespace-nowrap"
            >
              {tx("contact")}
            </Link>
          </li>
          <li className="px-[8px]">
            <button
              type="button"
              className="lg:text-[0.75vw] text-[11.5px] font-normal leading-[1.2vw] text-center text-[#f4f7fb]/90 whitespace-nowrap"
              onClick={() => setLang(lang === "am" ? "en" : "am")}
              aria-label={lang === "am" ? "Switch to English" : "Switch to Amharic"}
            >
              {tx("language")}
            </button>
          </li>
          {isAdmin ? (
            <li className="pl-[8px]">
              <Link
                href="/admin/"
                className="lg:text-[0.75vw] text-[11.5px] font-normal leading-[1.2vw] text-center uppercase text-[#f4f7fb]/80 whitespace-nowrap"
              >
                {tx("adminPanel")}
              </Link>
            </li>
          ) : null}
        </ul>
      </nav>
    </div>
  );
}

export default Navbar;
