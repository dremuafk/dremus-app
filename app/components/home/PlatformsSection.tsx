"use client";

import { Icon } from "@iconify/react";

const platforms = [
  {
    icon: "mdi:microsoft-windows",
    title: "Windows desktop",
    body: "Download PC installers directly from Dremu's App when a release is published.",
  },
  {
    icon: "mdi:google-play",
    title: "Google Play",
    body: "Android apps are listed on Google Play so people can install and update the trusted way.",
  },
  {
    icon: "mdi:web",
    title: "Web / Online",
    body: "Browser tools you can open without installing — measure, save, and work from any modern desktop.",
  },
];

function PlatformsSection() {
  return (
    <section id="platforms" className="relative bg-[#e8eef5] lg:px-[80px] px-[24px] lg:py-[120px] py-[90px]">
      <p className="lg:text-[0.75vw] text-[11.5px] font-normal tracking-[0.2em] uppercase text-[#152238]">
        Platforms
      </p>
      <h2 className="lg:text-[3vw] text-[36px] font-medium text-[#152238] mt-[16px] max-w-[18ch]">
        Built for PC, phone, and web
      </h2>

      <div className="mt-[60px] grid lg:grid-cols-3 grid-cols-1 gap-[40px]">
        {platforms.map((item) => (
          <div key={item.title} className="site-card border-t border-[#152238]/20 pt-8">
            <Icon icon={item.icon} className="w-10 h-10 text-[#3d7ea6] mb-6" />
            <h3 className="lg:text-[1.4vw] text-[24px] font-medium text-[#152238]">{item.title}</h3>
            <p className="mt-4 lg:text-[1vw] text-[15px] leading-[1.6] text-[#152238]/80 max-w-[40ch]">
              {item.body}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

export default PlatformsSection;
