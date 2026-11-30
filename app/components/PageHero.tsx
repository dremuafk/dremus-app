"use client";

import { motion } from "framer-motion";

interface PageHeroProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
}

function PageHero({ eyebrow, title, subtitle }: PageHeroProps) {
  return (
    <section className="relative min-h-[55vh] flex items-end pb-16 lg:px-[80px] px-[24px] pt-32 overflow-hidden bg-[#0b1220]">
      <div
        className="absolute inset-0"
        style={{
          background: "linear-gradient(145deg, #0b1220 0%, #1a2d45 48%, #3d7ea6 130%)",
        }}
      />
      <div
        className="absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            "radial-gradient(circle at 25% 30%, rgba(74,144,200,0.35) 0%, transparent 42%)",
        }}
      />
      <div className="relative z-10 max-w-[900px]">
        <p className="text-[#e8eef5]/70 tracking-[0.25em] uppercase text-[12px]">{eyebrow}</p>
        <motion.h1
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mt-4 text-[#e8eef5] font-black uppercase lg:text-[6vw] text-[42px] lg:leading-[6.2vw] leading-[46px]"
        >
          {title}
        </motion.h1>
        {subtitle && (
          <p className="mt-5 text-[#e8eef5]/85 lg:text-[1.1vw] text-[15px] max-w-[46ch] leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
    </section>
  );
}

export default PageHero;
