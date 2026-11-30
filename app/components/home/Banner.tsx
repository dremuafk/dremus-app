"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useScroll, useTransform, AnimatePresence } from "framer-motion";
import { asset } from "@/lib/paths";

/**
 * Home hero slides — alternate LandPlot Mapper and Smart CV photos.
 * To change later: edit this list (image + icon + gradient). See USER_GUIDE.txt.
 */
const slides = [
  {
    image: asset("/apps/landplot-mapper/promo-landscape.jpg"),
    icon: asset("/apps/landplot-mapper/icon-transparent.png"),
    gradient: "linear-gradient(145deg, #0b1220 0%, #0f1a2a 40%, #1a2d45 70%, #3d7ea6 120%)",
    position: "center",
  },
  {
    image: asset("/apps/smart-cv/screenshot-2.jpg"),
    icon: asset("/apps/smart-cv/icon-transparent.png"),
    gradient: "linear-gradient(160deg, #0f1a2a 0%, #243b5c 45%, #4a90c8 110%)",
    position: "top",
  },
  {
    image: asset("/apps/landplot-mapper/screenshot-home.jpg"),
    icon: asset("/apps/landplot-mapper/icon-transparent.png"),
    gradient: "linear-gradient(135deg, #0b1220 0%, #152238 50%, #2b4c7e 100%)",
    position: "center",
  },
  {
    image: asset("/apps/smart-cv/screenshot-3.jpg"),
    icon: asset("/apps/smart-cv/icon-transparent.png"),
    gradient: "linear-gradient(150deg, #1a2d45 0%, #243b5c 50%, #3d7ea6 100%)",
    position: "top",
  },
];

function Banner() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1.3]);

  const [currentSlide, setCurrentSlide] = useState(0);
  const [progress, setProgress] = useState(0);
  const [completedSlides, setCompletedSlides] = useState<number[]>([]);

  const line1 = "DREMU'S";
  const line2 = "APP";

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          setCompletedSlides((done) =>
            done.includes(currentSlide) ? done : [...done, currentSlide]
          );
          const nextSlide = (currentSlide + 1) % slides.length;
          setCurrentSlide(nextSlide);
          if (nextSlide === 0) setCompletedSlides([]);
          return 0;
        }
        return prev + 0.2;
      });
    }, 10);
    return () => clearInterval(interval);
  }, [currentSlide]);

  return (
    <motion.div ref={containerRef} style={{ scale }} className="fixed left-0 top-0 w-screen z-[1]">
      <section className="flex flex-col p-0 bg-[#1a2d45] relative justify-center w-full h-screen overflow-hidden">
        <div className="absolute w-full h-full flex items-end justify-center pb-[15vh]">
          <div className="absolute top-0 left-0 w-full h-full">
            <div className="absolute md:bottom-[7.5vh] bottom-[17.5vh] left-0 w-full h-fit flex flex-row justify-between z-[100] items-center py-0 px-[2.5vw]">
              {slides.map((_, index) => (
                <div
                  key={index}
                  className="relative md:w-[23.5%] w-[21%] md:h-[.25vh] h-[.75vw] rounded-[100px] bg-[#e8eef510] backdrop-blur-[3px]"
                >
                  <motion.div
                    className="absolute top-0 left-0 md:h-[.25vh] h-[.75vw] rounded-[100px] bg-[#e8eef5]"
                    initial={{ width: "0%" }}
                    animate={{
                      width:
                        currentSlide === index
                          ? `${progress}%`
                          : completedSlides.includes(index) || currentSlide > index
                            ? "100%"
                            : "0%",
                    }}
                    transition={{ duration: 0.1 }}
                  />
                </div>
              ))}
            </div>

            <div className="bg-[#0b1220] h-[100vh] relative">
              <div className="overflow-hidden relative h-full">
                <AnimatePresence custom={1} initial={false}>
                  <motion.div
                    key={currentSlide}
                    initial={{ x: 1000, opacity: 0, scale: 1.1 }}
                    animate={{
                      x: 0,
                      opacity: 1,
                      scale: 1,
                      transition: {
                        x: { type: "spring", stiffness: 300, damping: 30 },
                        opacity: { duration: 0.5 },
                        scale: { duration: 0.8 },
                      },
                    }}
                    exit={{
                      x: -1000,
                      opacity: 0,
                      scale: 1.1,
                      transition: {
                        x: { type: "spring", stiffness: 300, damping: 30 },
                        opacity: { duration: 0.3 },
                        scale: { duration: 0.5 },
                      },
                    }}
                    className="absolute left-0 w-full h-[100vh]"
                    style={{ background: slides[currentSlide].gradient }}
                  >
                    {/* App photo over the color slide */}
                    <div
                      className="absolute inset-0 bg-cover opacity-45"
                      style={{
                        backgroundImage: `url(${slides[currentSlide].image})`,
                        backgroundPosition: slides[currentSlide].position,
                      }}
                    />
                    {/* Dark blue wash so DREMU'S APP text stays readable */}
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          "linear-gradient(180deg, rgba(11,18,32,0.55) 0%, rgba(15,26,42,0.35) 45%, rgba(11,18,32,0.75) 100%)",
                      }}
                    />
                    {/* App icon (transparent PNG when available; rounded mask for store icons) */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none pb-[18vh]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={slides[currentSlide].icon}
                        alt=""
                        className="w-[26vw] max-w-[200px] min-w-[110px] h-auto drop-shadow-2xl opacity-95 rounded-[22%]"
                      />
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>

          <div className="text-center z-50 w-full px-[4vw] md:m-0 md:mb-0 mb-[17.5vw] overflow-hidden">
            <h1 className="text-[#e8eef5] font-black lg:text-[9vw] text-[14vw] lg:leading-[9vw] leading-[13vw] uppercase">
              <motion.div
                className="block"
                initial="hidden"
                animate="visible"
                variants={{
                  hidden: { opacity: 0 },
                  visible: {
                    opacity: 1,
                    transition: { staggerChildren: 0.05, delayChildren: 0.2 },
                  },
                }}
              >
                {line1.split("").map((char, index) => (
                  <motion.span
                    key={`l1-${index}`}
                    variants={{
                      hidden: { opacity: 0, y: 20 },
                      visible: {
                        opacity: 1,
                        y: 0,
                        transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] },
                      },
                    }}
                    className="inline-block"
                  >
                    {char === " " ? "\u00A0" : char}
                  </motion.span>
                ))}
              </motion.div>
              <motion.div
                className="block"
                initial="hidden"
                animate="visible"
                variants={{
                  hidden: { opacity: 0 },
                  visible: {
                    opacity: 1,
                    transition: { staggerChildren: 0.05, delayChildren: 0.5 },
                  },
                }}
              >
                {line2.split("").map((char, index) => (
                  <motion.span
                    key={`l2-${index}`}
                    variants={{
                      hidden: { opacity: 0, y: 20 },
                      visible: {
                        opacity: 1,
                        y: 0,
                        transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] },
                      },
                    }}
                    className="inline-block"
                  >
                    {char}
                  </motion.span>
                ))}
              </motion.div>
            </h1>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1, duration: 0.6 }}
              className="mt-6 text-[#e8eef5]/85 lg:text-[1vw] text-[13px] tracking-[0.25em] uppercase px-6"
            >
              Desktop & Android apps
            </motion.p>
          </div>
        </div>
      </section>
    </motion.div>
  );
}

export default Banner;
