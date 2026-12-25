import { asset } from "@/lib/paths";

/**
 * Server-rendered hero shell so the brand paints before client JS
 * (framer-motion / Firebase catalog) arrives. Banner hydrates on top.
 */
export default function HeroFirstPaint() {
  const image = asset("/apps/landplot-mapper/promo-landscape.webp");
  const icon = asset("/apps/landplot-mapper/icon-transparent.webp");
  const gradient =
    "linear-gradient(145deg, #0b1220 0%, #0f1a2a 40%, #1a2d45 70%, #3d7ea6 120%)";

  return (
    <div className="fixed left-0 top-0 w-screen z-[1]" aria-hidden="true">
      <section
        className="flex flex-col p-0 relative justify-center w-full h-screen overflow-hidden"
        style={{ background: gradient }}
      >
        <div
          className="absolute inset-0 bg-cover opacity-45"
          style={{
            backgroundImage: `url(${image})`,
            backgroundPosition: "center",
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
            src={icon}
            alt="LandPlot Mapper icon"
            width={200}
            height={200}
            fetchPriority="high"
            decoding="async"
            className="site-icon-float w-[26vw] max-w-[200px] min-w-[110px] h-auto drop-shadow-2xl opacity-95 rounded-[22%]"
          />
        </div>
        <div className="relative z-50 text-center w-full px-[4vw] md:m-0 md:mb-0 mb-[17.5vw]">
          <h1 className="text-[#e8eef5] font-black lg:text-[9vw] text-[14vw] lg:leading-[9vw] leading-[13vw] uppercase">
            <span className="block">DREMU&apos;S</span>
            <span className="block">APP</span>
          </h1>
          <p className="mt-6 text-[#e8eef5]/85 lg:text-[1vw] text-[13px] tracking-[0.25em] uppercase px-6">
            Desktop, Android & web
          </p>
        </div>
      </section>
    </div>
  );
}
