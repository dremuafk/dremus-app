import type { Metadata } from "next";
import InnerPageShell from "../components/InnerPageShell";
import PageHero from "../components/PageHero";
import { pageMetadata } from "@/lib/seo";
import { CONTACT_EMAIL, CONTACT_TELEGRAM } from "@/lib/apps";

export const metadata: Metadata = pageMetadata({
  title: "Privacy policy",
  description:
    "How Dremu's App handles contact messages, phrase downloads, ads, cookies, and visitor IP addresses.",
  path: "/privacy/",
});

export default function PrivacyPage() {
  return (
    <InnerPageShell>
      <PageHero
        eyebrow="Legal"
        title="Privacy"
        subtitle="What this website stores, why ads appear, and how download phrases are checked."
      />
      <article className="lg:px-[80px] px-[24px] lg:py-[90px] py-[60px] max-w-[760px] text-[#152238] space-y-8 text-[15px] leading-[1.7]">
        <section>
          <h2 className="text-2xl font-medium">Who we are</h2>
          <p className="mt-3">
            Dremu&apos;s App is run by Murtessa Afework. Contact: {CONTACT_EMAIL} or Telegram{" "}
            {CONTACT_TELEGRAM}.
          </p>
        </section>
        <section>
          <h2 className="text-2xl font-medium">What we collect</h2>
          <ul className="mt-3 list-disc pl-5 space-y-2">
            <li>Contact form name, email, and message, so we can reply.</li>
            <li>
              Phrase-code download checks: the phrase, app id, browser user agent, and the
              visitor IP address seen by our Cloud Function. We use this to stop phrase sharing
              and to investigate abuse.
            </li>
            <li>Optional “waiting for it” taps for in-progress apps. Counts stay admin-only.</li>
            <li>Admin sign-in uses Google. Only the listed admin account can open /admin.</li>
          </ul>
        </section>
        <section>
          <h2 className="text-2xl font-medium">Ads and visitor lookups</h2>
          <p className="mt-3">
            The free LandPlot Mapper web tool is supported by ads. Ads run on the online mapper
            and on the iPhone Home Screen shortcut for that mapper. The home page and the other
            site pages do not load ad networks. On the mapper, Adsterra, Monetag, and AdsJumbo
            are asked first for each ad spot. Google AdSense is asked last. The network that
            fills first keeps that spot, and a house ad stays visible if none of them fill.
            Those networks can use cookies, device data, and your IP address to choose and
            measure ads. The ads notice tells you this; it does not turn ads off.
          </p>
        </section>
        <section>
          <h2 className="text-2xl font-medium">Cookies and local storage</h2>
          <p className="mt-3">
            Essential storage remembers the ads notice, language, LandPlot drafts, and similar
            on-device settings. Ad networks may also set their own cookies while ads are shown.
            You can clear site data in your browser at any time.
          </p>
        </section>
        <section>
          <h2 className="text-2xl font-medium">Maps and picture reading</h2>
          <p className="mt-3">
            LandPlot maps load Google map tiles, so Google receives normal tile requests from
            your browser. Picture-to-coordinates uses Google Gemini on our server. The picture
            is sent to that service to read the table; the Gemini API key is not placed in the
            public website.
          </p>
        </section>
        <section>
          <h2 className="text-2xl font-medium">How long we keep data</h2>
          <p className="mt-3">
            Download logs stay until the admin deletes them. Contact messages stay until we
            have answered and no longer need them. Phrase codes stay until the admin deletes
            them.
          </p>
        </section>
        <section>
          <h2 className="text-2xl font-medium">Your choices</h2>
          <p className="mt-3">
            Email {CONTACT_EMAIL} to ask what we hold about a download or contact message, or
            to ask us to delete it where the law allows.
          </p>
        </section>
      </article>
    </InnerPageShell>
  );
}
