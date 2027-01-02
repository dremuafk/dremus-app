import type { Metadata } from "next";
import InnerPageShell from "../components/InnerPageShell";
import PageHero from "../components/PageHero";
import { pageMetadata } from "@/lib/seo";
import { CONTACT_EMAIL, CONTACT_TELEGRAM } from "@/lib/apps";

export const metadata: Metadata = pageMetadata({
  title: "Privacy policy",
  description:
    "How Dremu's App handles contact messages, phrase downloads, Google AdSense, ads, cookies, and visitor IP addresses.",
  path: "/privacy/",
});

export default function PrivacyPage() {
  return (
    <InnerPageShell>
      <PageHero
        eyebrow="Legal"
        title="Privacy"
        subtitle="What this website stores, why ads appear, and how download phrases are checked. Last updated 31 December 2026."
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
              and to investigate abuse. Trial phrase requests also store the app id and IP so
              a one-month trial can be limited. Unused trial codes expire after 5 minutes.
            </li>
            <li>Optional “waiting for it” taps for in-progress apps. Counts stay admin-only.</li>
            <li>Admin sign-in uses Google. Only the listed admin account can open /admin.</li>
          </ul>
        </section>
        <section>
          <h2 className="text-2xl font-medium">Ads and visitor lookups</h2>
          <p className="mt-3">
            The free LandPlot Mapper web tool is supported by ads. The online mapper
            is hosted at landplot-mapper.pages.dev. This website also loads the
            Google AdSense script so Google can review the site and, after
            approval, serve ads. On the online mapper, Adsterra currently fills the
            visible ad spots. Ad networks can use cookies, device data, and your IP
            address to choose and measure ads. The ads notice tells you this; it
            does not turn ads off.
          </p>
          <p className="mt-3">
            Third party vendors, including Google, use cookies to serve ads based on
            a user&apos;s prior visits to this website or other websites. Google&apos;s use of
            advertising cookies enables it and its partners to serve ads to users
            based on their visit to this site and/or other sites on the Internet.
            Users may opt out of personalized advertising by visiting{" "}
            <a
              href="https://www.google.com/settings/ads"
              className="underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google Ads Settings
            </a>
            . You can also opt out of some third-party vendors&apos; use of cookies for
            personalized advertising at{" "}
            <a
              href="https://www.aboutads.info/"
              className="underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              www.aboutads.info
            </a>
            .
          </p>
          <p className="mt-3">
            Other vendors that may serve ads on the mapper include Adsterra. See{" "}
            <a
              href="https://adsterra.com/privacy-policy/"
              className="underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              Adsterra&apos;s privacy policy
            </a>{" "}
            for that network&apos;s cookie and opt-out options. How Google uses data
            when you use partner sites is explained at{" "}
            <a
              href="https://policies.google.com/technologies/partner-sites"
              className="underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              How Google uses information from sites or apps that use our services
            </a>
            .
          </p>
        </section>
        <section>
          <h2 className="text-2xl font-medium">Cookies and local storage</h2>
          <p className="mt-3">
            Essential storage remembers the ads notice, language, LandPlot drafts, and similar
            on-device settings. Third parties, including Google, may place and read cookies on
            your browser, or use web beacons or IP addresses, as a result of ad serving on this
            website. You can clear site data in your browser at any time.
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
            have answered and no longer need them. Paid phrase codes stay until the admin
            deletes them. Trial phrase codes stay on the admin list. Unused trial codes turn
            off when the 5-minute download window ends. Payment screenshots stay until the
            admin reviews the request. A renewal phrase is stored with the PC id it is locked to.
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
