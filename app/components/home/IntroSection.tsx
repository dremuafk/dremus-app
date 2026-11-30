"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import ButtonLink from "../ButtonLink";

function IntroSection() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [40, -40]);

  return (
    <section ref={ref} className="relative bg-[#e8eef5] lg:px-[80px] px-[24px] lg:py-[140px] py-[100px]">
      <motion.div style={{ y }} className="max-w-[1100px] mx-auto">
        <p className="lg:text-[0.75vw] text-[11.5px] font-normal tracking-[0.2em] uppercase text-[#152238]">
          Welcome
        </p>
        <h2 className="lg:text-[3.2vw] text-[36px] font-medium lg:leading-[3.6vw] leading-[42px] text-[#152238] mt-[20px] max-w-[18ch]">
          One home for every app we ship.
        </h2>
        <p className="lg:text-[1.05vw] text-[16px] lg:leading-[1.6vw] leading-[26px] text-[#152238]/85 mt-[40px] max-w-[52ch]">
          Dremu&apos;s App is where you download our Windows builds and open our Android apps on Google Play. Clear
          pages, real install notes, and links that point where they should.
        </p>
        <ButtonLink href="/apps/" color="#152238" text="Browse apps" />
      </motion.div>
    </section>
  );
}

export default IntroSection;
