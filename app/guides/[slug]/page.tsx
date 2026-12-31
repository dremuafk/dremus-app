import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import InnerPageShell from "@/app/components/InnerPageShell";
import PageHero from "@/app/components/PageHero";
import { guideBySlug, guides } from "@/lib/guides";
import { pageMetadata } from "@/lib/seo";

export function generateStaticParams() {
  return guides.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = guideBySlug(slug);
  if (!guide) {
    return pageMetadata({
      title: "Guide not found",
      description: "That guide is not on Dremu's App.",
      path: `/guides/${slug}/`,
      index: false,
    });
  }
  return pageMetadata({
    title: guide.title,
    description: guide.description,
    path: `/guides/${guide.slug}/`,
  });
}

export default async function GuidePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = guideBySlug(slug);
  if (!guide) notFound();

  return (
    <InnerPageShell>
      <PageHero eyebrow={guide.eyebrow} title={guide.title} subtitle={guide.description} />
      <article className="lg:px-[80px] px-[24px] lg:py-[90px] py-[60px] max-w-[760px] text-[#152238] space-y-8 text-[15px] leading-[1.7]">
        <p>{guide.intro}</p>
        {guide.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-2xl font-medium">{section.heading}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph} className="mt-3">
                {paragraph}
              </p>
            ))}
            {section.bullets ? (
              <ul className="mt-3 list-disc pl-5 space-y-2">
                {section.bullets.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
        <p>
          <Link href="/guides/" className="underline">
            All guides
          </Link>
          {" · "}
          <Link href="/apps/landplot-mapper/" className="underline">
            LandPlot Mapper
          </Link>
          {" · "}
          <Link href="/contact/" className="underline">
            Contact
          </Link>
        </p>
      </article>
    </InnerPageShell>
  );
}
