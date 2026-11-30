"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import Navbar from "./Navbar";
import MobNavbar from "./MobNavbar";
import Footer from "./Footer";

export default function InnerPageShell({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    function raf(time: number) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);
    return () => lenis.destroy();
  }, []);

  return (
    <>
      <div id="top" />
      <Navbar />
      <MobNavbar />
      <main className="relative z-10 bg-[#f0f4f8]">{children}</main>
      <Footer />
    </>
  );
}
