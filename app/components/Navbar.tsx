"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "./AuthProvider";

function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const { isAdmin } = useAuth();
  const pathname = usePathname();
  const isAdminRoute = pathname === "/admin" || pathname.startsWith("/admin/");
  const isHome = pathname === "/" || pathname === "";
  const solid = !isHome || isScrolled;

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
              About
            </Link>
          </li>
          <li className="px-[12px]">
            <Link
              href="/apps/"
              className="py-[2px] lg:text-[0.75vw] text-[11.5px] font-normal leading-[1.2vw] text-center uppercase text-[#f4f7fb]"
            >
              Apps
            </Link>
          </li>
          <li className="px-[12px]">
            <Link
              href="/#platforms"
              className="py-[2px] lg:text-[0.75vw] text-[11.5px] font-normal leading-[1.2vw] text-center uppercase text-[#f4f7fb]"
            >
              Platforms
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
              Get In Touch
            </Link>
          </li>
          <li className="pl-[12px]">
            <Link
              href="/apps/"
              className="min-w-[9vw] px-[1.2vw] h-[2vw] bg-[#3d7ea6] rounded-[60px] flex items-center justify-center lg:text-[0.75vw] text-[11.5px] font-normal leading-[1.2vw] text-center uppercase text-[#f4f7fb] whitespace-nowrap"
            >
              Download Apps
            </Link>
          </li>
          <li className="pl-[8px]">
            <Link
              href="/admin/"
              className="lg:text-[0.75vw] text-[11.5px] font-normal leading-[1.2vw] text-center uppercase text-[#f4f7fb]/80 whitespace-nowrap"
            >
              {isAdmin ? "Admin panel" : "Admin"}
            </Link>
          </li>
        </ul>
      </nav>
    </div>
  );
}

export default Navbar;
