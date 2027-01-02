import type { Metadata } from "next";
import InnerPageShell from "../components/InnerPageShell";
import PageHero from "../components/PageHero";
import { pageMetadata } from "@/lib/seo";
import { CONTACT_EMAIL } from "@/lib/apps";

export const metadata: Metadata = pageMetadata({
  title: "Terms of use",
  description: "Terms for using Dremu's App downloads, phrase codes, and the LandPlot web tool.",
  path: "/terms/",
});

export default function TermsPage() {
  return (
    <InnerPageShell>
      <PageHero
        eyebrow="Legal"
        title="Terms"
        subtitle="Rules for downloads, phrase codes, and the free browser tools."
      />
      <article className="lg:px-[80px] px-[24px] lg:py-[90px] py-[60px] max-w-[760px] text-[#152238] space-y-8 text-[15px] leading-[1.7]">
        <section>
          <h2 className="text-2xl font-medium">Using the site</h2>
          <p className="mt-3">
            You may browse Dremu&apos;s App, download listed apps you are licensed to use, and
            try the public web tools. Do not attack the site, scrape it aggressively, or try to
            bypass phrase checks.
          </p>
        </section>
        <section>
          <h2 className="text-2xl font-medium">Phrase codes and Windows licenses</h2>
          <p className="mt-3">
            A Windows phrase is a one-computer license unless the admin issued extra seats.
            You may request a trial phrase for a phrase-gated app. Use that trial code to
            download within 5 minutes. After download the trial is active for one month on
            the PC that activates it. If that license ends, request a new phrase in the
            installed app. That renewal phrase works only on the same PC. Do not share,
            resell, or publish phrase codes.
            Activation binds the installer to one PC. Copying the install to another computer
            needs another seat.
          </p>
        </section>
        <section>
          <h2 className="text-2xl font-medium">LandPlot Mapper is a field notebook</h2>
          <p className="mt-3">
            Area, maps, and reports help you record plots. They are not a substitute for a
            licensed survey. Check coordinates and local rules before you rely on a report.
          </p>
        </section>
        <section>
          <h2 className="text-2xl font-medium">Ads and third parties</h2>
          <p className="mt-3">
            The online LandPlot Mapper shows ads. This website also loads Google
            AdSense for review and, after approval, ad serving. Google Play, maps,
            and ad networks have their own terms. We are not responsible for
            third-party sites we link to.
          </p>
        </section>
        <section>
          <h2 className="text-2xl font-medium">No warranty</h2>
          <p className="mt-3">
            Software is provided as-is. We work to keep downloads and the web tool available,
            but we do not promise uninterrupted service.
          </p>
        </section>
        <section>
          <h2 className="text-2xl font-medium">Contact</h2>
          <p className="mt-3">Questions about these terms: {CONTACT_EMAIL}.</p>
        </section>
      </article>
    </InnerPageShell>
  );
}
