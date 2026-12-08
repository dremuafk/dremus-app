"use client";

import type { TeamMember } from "@/lib/about";

type Props = {
  members: TeamMember[];
};

export default function AboutTeamSection({ members }: Props) {
  if (!members.length) return null;

  return (
    <section className="bg-[#f0f4f8] lg:px-[80px] px-[24px] lg:py-[110px] py-[80px]">
      <div className="max-w-[1100px]">
        <p className="text-[11.5px] tracking-[0.2em] uppercase text-[#152238]/70">Our team</p>
        <h2 className="mt-3 text-[32px] lg:text-[2.6vw] font-medium text-[#152238] leading-tight max-w-[16ch]">
          People behind the products
        </h2>
        <p className="mt-4 text-[15px] leading-[1.6] text-[#152238]/75 max-w-[52ch]">
          A small studio team focused on design, engineering, and reliable releases.
        </p>
      </div>

      <div className="mt-10 -mx-[24px] lg:mx-0">
        <div className="flex gap-5 overflow-x-auto px-[24px] lg:px-0 pb-3 snap-x snap-mandatory [scrollbar-width:thin]">
          {members.map((member) => (
            <article
              key={member.id}
              className="snap-start shrink-0 w-[78vw] max-w-[300px] lg:w-[280px] bg-white border border-[#152238]/10 p-5"
            >
              <div className="relative w-full aspect-square overflow-hidden bg-[#0f1a2a]">
                {member.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={member.photoUrl}
                    alt={member.name}
                    className="absolute inset-0 w-full h-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-[#a8b6c8] text-[28px] font-medium tracking-[0.08em] uppercase">
                    {(member.name || "?").trim().charAt(0)}
                  </div>
                )}
              </div>
              <h3 className="mt-5 text-[18px] font-medium text-[#152238]">{member.name}</h3>
              <p className="mt-1 text-[11px] tracking-[0.16em] uppercase text-[#3d7ea6]">
                {member.title}
              </p>
              <p className="mt-3 text-[14px] leading-[1.65] text-[#152238]/75">{member.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
