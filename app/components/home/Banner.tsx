"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useScroll, useTransform, AnimatePresence } from "framer-motion";
import { asset } from "@/lib/paths";
import { apps as staticApps } from "@/lib/apps";
import {
  buildHeroSlides,
  defaultHomeSettings,
  MIN_HERO_SLIDES,
  type HeroSlide,
  type HomeSettings,
} from "@/lib/homeSettings-core";
import type { SiteApp } from "@/lib/catalog";

function fallbackApps(): SiteApp[] {
  return staticApps.map((app, index) => ({
    ...app,
    visible: true,
    downloadsPaused: false,
    inProgress: app.id === "building-boq",
    requiresPhrase: app.id === "landplot-mapper",
    sortOrder: index,
  }));
}

const fallbackBase: HeroSlide[] = [
  {
    id: "fallback-1",
    image: asset("/apps/landplot-mapper/promo-landscape.webp"),
    icon: asset("/apps/landplot-mapper/icon-transparent.webp"),
    gradient: "linear-gradient(145deg, #0b1220 0%, #0f1a2a 40%, #1a2d45 70%, #3d7ea6 120%)",
    position: "center",
    appName: "LandPlot Mapper",
  },
  {
    id: "fallback-2",
    image: asset("/apps/smart-cv/screenshot-2.webp"),
    icon: asset("/apps/smart-cv/icon-transparent.webp"),
    gradient: "linear-gradient(160deg, #0f1a2a 0%, #243b5c 45%, #4a90c8 110%)",
    position: "top",
    appName: "Smart CV",
  },
];

const fallbackSlides: HeroSlide[] = Array.from({ length: MIN_HERO_SLIDES }, (_, i) => {
  const source = fallbackBase[i % fallbackBase.length];
  return { ...source, id: `${source.id}-rot-${i}` };
});

function Banner() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [enableParallax, setEnableParallax] = useState(false);
  const [apps, setApps] = useState<SiteApp[]>(() => fallbackApps());
  const [settings, setSettings] = useState<HomeSettings>({ ...defaultHomeSettings });

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });
  const scale = useTransform(scrollYProgress, [0, 1], [1, enableParallax ? 1.15 : 1]);

  const [currentSlide, setCurrentSlide] = useState(0);
  const [progress, setProgress] = useState(0);
  const [completedSlides, setCompletedSlides] = useState<number[]>([]);
  const [allowMotion, setAllowMotion] = useState(false);

  useEffect(() => {
    setAllowMotion(true);
    setEnableParallax(window.matchMedia("(min-width: 1024px) and (pointer: fine)").matches);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const local = fallbackApps();

    const run = async () => {
      // Firebase catalog loads after first paint so it does not block the hero.
      const [{ loadPublicApps, mergeWithLocalMedia }, { loadHomeSettings }] =
        await Promise.all([
          import("@/lib/catalog"),
          import("@/lib/homeSettings"),
        ]);
      if (cancelled) return;
      const [list, home] = await Promise.all([
        loadPublicApps(),
        loadHomeSettings(),
      ]);
      if (cancelled) return;
      if (list.length) setApps(mergeWithLocalMedia(list, local));
      setSettings(home);
    };

    let idleId: number | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const ric = (
      window as Window & {
        requestIdleCallback?: (
          cb: () => void,
          opts?: { timeout: number },
        ) => number;
        cancelIdleCallback?: (id: number) => void;
      }
    ).requestIdleCallback;
    if (typeof ric === "function") {
      idleId = ric(() => void run(), { timeout: 1800 });
    } else {
      timeoutId = setTimeout(() => void run(), 400);
    }

    return () => {
      cancelled = true;
      if (
        idleId != null &&
        typeof (
          window as Window & { cancelIdleCallback?: (id: number) => void }
        ).cancelIdleCallback === "function"
      ) {
        (
          window as Window & { cancelIdleCallback: (id: number) => void }
        ).cancelIdleCallback(idleId);
      }
      if (timeoutId != null) clearTimeout(timeoutId);
    };
  }, []);

  const slides = useMemo(() => {
    const built = buildHeroSlides(apps, settings);
    return built.length ? built : fallbackSlides;
  }, [apps, settings]);

  useEffect(() => {
    setCurrentSlide((prev) => (prev >= slides.length ? 0 : prev));
    setCompletedSlides([]);
    setProgress(0);
  }, [slides.length]);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || slides.length <= 1) return;

    const tickMs = 50;
    const steps = Math.max(1, Math.round((settings.heroSecondsPerSlide * 1000) / tickMs));
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          setCompletedSlides((done) =>
            done.includes(currentSlide) ? done : [...done, currentSlide],
          );
          const nextSlide = (currentSlide + 1) % slides.length;
          setCurrentSlide(nextSlide);
          if (nextSlide === 0) setCompletedSlides([]);
          return 0;
        }
        return prev + 100 / steps;
      });
    }, tickMs);
    return () => clearInterval(interval);
  }, [currentSlide, slides.length, settings.heroSecondsPerSlide]);

  const slide = slides[currentSlide] || slides[0];

  return (
    <motion.div ref={containerRef} style={{ scale }} className="fixed left-0 top-0 w-screen z-[1]">
      <section className="flex flex-col p-0 bg-[#1a2d45] relative justify-center w-full h-screen overflow-hidden">
        <div className="absolute w-full h-full flex items-end justify-center pb-[15vh]">
          <div className="absolute top-0 left-0 w-full h-full">
            <div className="absolute md:bottom-[7.5vh] bottom-[17.5vh] left-0 w-full h-fit flex flex-row justify-between gap-[1.2%] z-[100] items-center py-0 px-[2.5vw]">
              {slides.map((item, index) => (
                <div
                  key={item.id}
                  className="relative flex-1 md:h-[.25vh] h-[.75vw] rounded-[100px] bg-[#e8eef510]"
                >
                  <div
                    className="absolute top-0 left-0 md:h-[.25vh] h-[.75vw] rounded-[100px] bg-[#e8eef5] transition-[width] duration-100 ease-linear"
                    style={{
                      width:
                        currentSlide === index
                          ? `${Math.min(100, progress)}%`
                          : completedSlides.includes(index) || currentSlide > index
                            ? "100%"
                            : "0%",
                    }}
                  />
                </div>
              ))}
            </div>

            <div className="bg-[#0b1220] h-[100vh] relative">
              <div className="overflow-hidden relative h-full">
                {!allowMotion && (
                  <div
                    className="absolute left-0 w-full h-[100vh]"
                    style={{ background: slides[0].gradient }}
                  >
                    <div
                      className="absolute inset-0 bg-cover opacity-45"
                      style={{
                        backgroundImage: `url(${slides[0].image})`,
                        backgroundPosition: slides[0].position,
                      }}
                    />
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          "linear-gradient(180deg, rgba(11,18,32,0.55) 0%, rgba(15,26,42,0.35) 45%, rgba(11,18,32,0.75) 100%)",
                      }}
                    />
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none pb-[18vh]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={slides[0].icon}
                        alt={slides[0].appName || "App icon"}
                        width={200}
                        height={200}
                        fetchPriority="high"
                        decoding="async"
                        className="site-icon-float w-[26vw] max-w-[200px] min-w-[110px] h-auto drop-shadow-2xl opacity-95 rounded-[22%]"
                      />
                    </div>
                  </div>
                )}

                {allowMotion && (
                  <AnimatePresence custom={1} initial={false}>
                    <motion.div
                      key={slide.id}
                      initial={{ opacity: 0.35, scale: 1.04 }}
                      animate={{
                        opacity: 1,
                        scale: 1,
                        transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
                      }}
                      exit={{
                        opacity: 0,
                        transition: { duration: 0.25 },
                      }}
                      className="absolute left-0 w-full h-[100vh]"
                      style={{ background: slide.gradient }}
                    >
                      <div
                        className="absolute inset-0 bg-cover opacity-45"
                        style={{
                          backgroundImage: `url(${slide.image})`,
                          backgroundPosition: slide.position,
                        }}
                      />
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            "linear-gradient(180deg, rgba(11,18,32,0.55) 0%, rgba(15,26,42,0.35) 45%, rgba(11,18,32,0.75) 100%)",
                        }}
                      />
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none pb-[18vh]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={slide.icon}
                          alt={slide.appName || "App icon"}
                          width={200}
                          height={200}
                          decoding="async"
                          className="site-icon-float w-[26vw] max-w-[200px] min-w-[110px] h-auto drop-shadow-2xl opacity-95 rounded-[22%]"
                        />
                      </div>
                    </motion.div>
                  </AnimatePresence>
                )}
              </div>
            </div>
          </div>

          <div className="text-center z-50 w-full px-[4vw] md:m-0 md:mb-0 mb-[17.5vw] overflow-hidden">
            <h1 className="text-[#e8eef5] font-black lg:text-[9vw] text-[14vw] lg:leading-[9vw] leading-[13vw] uppercase">
              <span className="block">DREMU&apos;S</span>
              <span className="block">APP</span>
            </h1>
            <p className="mt-6 text-[#e8eef5]/85 lg:text-[1vw] text-[13px] tracking-[0.25em] uppercase px-6">
              Desktop, Android & web
            </p>
          </div>
        </div>
      </section>
    </motion.div>
  );
}

export default Banner;
