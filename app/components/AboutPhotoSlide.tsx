"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { clampSlideOverlay, type AboutPhoto } from "@/lib/about";

type Props = {
  photos: AboutPhoto[];
  /** Full-bleed slow background behind About content. */
  variant?: "background" | "card";
  /**
   * Wash strength over background slides (0–100).
   * Lower = clearer photos; higher = stronger cover for text.
   */
  overlay?: number;
};

function backgroundWash(overlayPercent: number): string {
  const p = clampSlideOverlay(overlayPercent) / 100;
  // At 100%: previous heavy wash. At ~40%: clearer slides. At 0%: barely tinted.
  const left = 0.18 + p * 0.74;
  const mid = 0.1 + p * 0.68;
  const right = 0.06 + p * 0.29;
  return `linear-gradient(105deg, rgba(232,238,245,${left}) 0%, rgba(232,238,245,${mid}) 42%, rgba(15,26,42,${right}) 100%)`;
}

export default function AboutPhotoSlide({
  photos,
  variant = "card",
  overlay = 40,
}: Props) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [progress, setProgress] = useState(0);
  const [completedSlides, setCompletedSlides] = useState<number[]>([]);
  const [allowMotion, setAllowMotion] = useState(false);
  const isBackground = variant === "background";

  useEffect(() => {
    setAllowMotion(true);
  }, []);

  useEffect(() => {
    setCurrentSlide(0);
    setProgress(0);
    setCompletedSlides([]);
  }, [photos.length]);

  useEffect(() => {
    if (photos.length <= 1) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return;

    // Background: ~12s per slide. Card: ~5s (home-hero pace).
    const tickMs = isBackground ? 80 : 50;
    const step = isBackground ? 0.65 : 1;

    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          setCompletedSlides((done) =>
            done.includes(currentSlide) ? done : [...done, currentSlide],
          );
          const nextSlide = (currentSlide + 1) % photos.length;
          setCurrentSlide(nextSlide);
          if (nextSlide === 0) setCompletedSlides([]);
          return 0;
        }
        return prev + step;
      });
    }, tickMs);
    return () => clearInterval(interval);
  }, [currentSlide, photos.length, isBackground]);

  if (photos.length === 0) return null;

  const slide = photos[Math.min(currentSlide, photos.length - 1)];

  const frame = (
    <>
      {!isBackground && photos.length > 1 && (
        <div className="absolute top-4 left-4 right-4 z-20 flex flex-row justify-between gap-2">
          {photos.map((_, index) => (
            <button
              key={`bar-${index}`}
              type="button"
              aria-label={`Show photo ${index + 1}`}
              className="relative h-[3px] flex-1 rounded-full bg-white/25 overflow-hidden"
              onClick={() => {
                setCurrentSlide(index);
                setProgress(0);
                setCompletedSlides(Array.from({ length: index }, (_, i) => i));
              }}
            >
              <span
                className="absolute inset-y-0 left-0 bg-white transition-[width] duration-100 ease-linear"
                style={{
                  width:
                    currentSlide === index
                      ? `${progress}%`
                      : completedSlides.includes(index) || currentSlide > index
                        ? "100%"
                        : "0%",
                }}
              />
            </button>
          ))}
        </div>
      )}

      {!allowMotion || photos.length === 1 ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={slide.url}
          alt={slide.alt}
          className={`absolute inset-0 w-full h-full object-cover ${
            isBackground ? "scale-105" : ""
          }`}
          loading="eager"
          decoding="async"
        />
      ) : (
        <AnimatePresence initial={false}>
          <motion.div
            key={slide.url + currentSlide}
            initial={
              isBackground
                ? { opacity: 0, scale: 1.06 }
                : { opacity: 0.35, scale: 1.04 }
            }
            animate={{
              opacity: 1,
              scale: isBackground ? 1.02 : 1,
              transition: {
                duration: isBackground ? 1.8 : 0.55,
                ease: [0.22, 1, 0.36, 1],
              },
            }}
            exit={{
              opacity: 0,
              transition: { duration: isBackground ? 1.2 : 0.25 },
            }}
            className="absolute inset-0"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={slide.url}
              alt={slide.alt}
              className="absolute inset-0 w-full h-full object-cover"
              decoding="async"
            />
          </motion.div>
        </AnimatePresence>
      )}

      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: isBackground
            ? backgroundWash(overlay)
            : "linear-gradient(180deg, rgba(11,18,32,0.35) 0%, rgba(11,18,32,0.05) 35%, rgba(11,18,32,0.45) 100%)",
        }}
      />
    </>
  );

  if (isBackground) {
    return (
      <div className="absolute inset-0 overflow-hidden" aria-hidden={!photos.length}>
        {frame}
      </div>
    );
  }

  return (
    <div className="relative w-full overflow-hidden rounded-[28px] bg-[#0f1a2a] aspect-[4/5] lg:aspect-[5/6]">
      {frame}
    </div>
  );
}
