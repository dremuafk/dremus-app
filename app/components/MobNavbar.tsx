"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@iconify/react";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "./AuthProvider";

function MobNavbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const { isAdmin } = useAuth();
  const pathname = usePathname();
  const isAdminRoute = pathname === "/admin" || pathname.startsWith("/admin/");
  const isHome = pathname === "/" || pathname === "";
  const solid = !isHome || isScrolled;

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 40);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = isMenuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMenuOpen]);

  const close = () => setIsMenuOpen(false);

  if (isAdminRoute) return null;

  return (
    <>
      <div
        className={`lg:hidden flex items-center justify-between fixed z-50 px-[1.25rem] py-[.875rem] w-full transition-all duration-300 ${
          solid ? "bg-[#0f1a2a]/95 backdrop-blur-md" : "bg-transparent"
        }`}
      >
        <Link href="/#top" className="font-black tracking-[0.28em] uppercase text-[#f4f7fb] text-[14px]">
          Dremu&apos;s App
        </Link>
        <button type="button" aria-label="Open menu" onClick={() => setIsMenuOpen(true)} className="text-[#f4f7fb]">
          <Icon icon="mdi:menu" className="w-7 h-7" />
        </button>
      </div>

      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            className="lg:hidden fixed inset-0 z-[60] bg-[#0f1a2a] flex flex-col px-8 pt-8 pb-12"
            initial={{ y: "-100%" }}
            animate={{ y: 0 }}
            exit={{ y: "-100%" }}
            transition={{ duration: 0.45, ease: "easeInOut" }}
          >
            <div className="flex items-center justify-between mb-16">
              <span className="font-black tracking-[0.28em] uppercase text-[#f4f7fb] text-[14px]">Dremu&apos;s App</span>
              <button type="button" aria-label="Close menu" onClick={close} className="text-[#f4f7fb]">
                <Icon icon="ic:round-close" className="w-8 h-8" />
              </button>
            </div>

            <nav className="flex flex-col gap-8 text-[#f4f7fb] text-[18px] tracking-[0.2em] uppercase">
              <Link href="/about/" onClick={close}>
                About
              </Link>
              <Link href="/apps/" onClick={close}>
                Apps
              </Link>
              <Link href="/#platforms" onClick={close}>
                Platforms
              </Link>
              <Link href="/contact/" onClick={close}>
                Contact
              </Link>
              <Link
                href="/apps/"
                onClick={close}
                className="mt-4 w-full h-12 bg-[#3d7ea6] rounded-[60px] flex items-center justify-center text-[13px]"
              >
                Download Apps
              </Link>
              <Link href="/admin/" onClick={close} className="text-[14px] opacity-80">
                {isAdmin ? "Admin panel" : "Admin"}
              </Link>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export default MobNavbar;
