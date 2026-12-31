import type { Metadata } from "next";
import Link from "next/link";
import InnerPageShell from "../components/InnerPageShell";
import PageHero from "../components/PageHero";
import { guides } from "@/lib/guides";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Guides",
  description:
    "Field guides for LandPlot Mapper and Smart CV: coordinates, file import, area reports, installs, and resumes.",
  path: "/guides/",
});

export default function GuidesPage() {
  return (
    <InnerPageShell>
      <PageHero
        eyebrow="Help"
        title="Guides"
        subtitle="Practical notes for mapping a plot, importing files, choosing a coordinate system, and installing the apps."
      />
      <section className="lg:px-[80px] px-[24px] lg:py-[90px] py-[60px] bg-[#f0f4f8]">
        <p className="max-w-[720px] text-[15px] leading-[1.7] text-[#152238] mb-12">
          These pages explain the work behind the apps, not only the download buttons.
          Read them before a field visit, or send a guide to someone who received a
          coordinate table and does not know which numbers to trust.
        </p>
        <ul className="grid gap-6 md:grid-cols-2 max-w-[980px]">
          {guides.map((guide) => (
            <li key={guide.slug}>
              <Link
                href={`/guides/${guide.slug}/`}
                className="block h-full rounded-2xl border border-[#d5deea] bg-white p-6 hover:border-[#3d7ea6] transition-colors"
              >
                <p className="text-[11px] tracking-[0.18em] uppercase text-[#3d7ea6]">
                  {guide.eyebrow}
                </p>
                <h2 className="mt-3 text-[22px] leading-snug text-[#152238]">{guide.title}</h2>
                <p className="mt-3 text-[14px] leading-relaxed text-[#152238]/80">
                  {guide.description}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </InnerPageShell>
  );
}
