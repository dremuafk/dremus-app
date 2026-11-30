"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import Navbar from "./components/Navbar";
import MobNavbar from "./components/MobNavbar";
import Banner from "./components/home/Banner";
import IntroSection from "./components/home/IntroSection";
import AppsSection from "./components/home/AppsSection";
import PlatformsSection from "./components/home/PlatformsSection";
import Footer from "./components/Footer";

export default function Home() {
  useEffect(() => {
    const lenis = new Lenis({
      lerp: 0.1,
      smoothWheel: true,
    });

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
      <Banner />

      <div className="w-full absolute bg-black mt-[100vh] z-10">
        <IntroSection />
        <AppsSection />
        <PlatformsSection />
        <Footer />
      </div>
    </>
  );
}
