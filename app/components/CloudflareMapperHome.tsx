import Link from "next/link";
import InnerPageShell from "./InnerPageShell";
import { CONTACT_EMAIL, CONTACT_TELEGRAM } from "@/lib/apps";
import { guides } from "@/lib/guides";
import { MAPPER_PATH } from "@/lib/mapper-online";

const mapperGuides = guides.filter((guide) =>
  [
    "use-landplot-mapper-online",
    "record-a-land-plot",
    "ethiopia-coordinate-systems",
    "import-excel-csv-kml-kmz",
    "measure-area-and-export-report",
    "install-landplot-mapper",
  ].includes(guide.slug),
);

/** Public homepage for the Cloudflare-hosted LandPlot Mapper site. */
export default function CloudflareMapperHome() {
  return (
    <InnerPageShell>
      <section className="lg:px-[80px] px-[24px] pt-[140px] pb-[50px] bg-[#0f1a2a] text-[#f4f7fb]">
        <p className="text-[12px] tracking-[0.22em] uppercase text-[#c9b48a]">
          Online field tool
        </p>
        <h1 className="mt-4 max-w-[820px] text-[34px] lg:text-[48px] leading-tight font-medium">
          LandPlot Mapper online
        </h1>
        <p className="mt-5 max-w-[720px] text-[16px] leading-[1.7] text-[#d5deea]">
          Record a land plot from coordinates, a map drawing, or an imported
          Excel, CSV, KML, or KMZ file. Measure area, perimeter, and side
          lengths, then export a map report. Plots stay in this browser unless
          you save a file.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href={MAPPER_PATH}
            className="inline-flex items-center h-11 px-5 rounded-[60px] bg-[#8C6A3D] text-[12px] tracking-[0.15em] uppercase"
          >
            Open the mapper
          </Link>
          <Link
            href="/guides/use-landplot-mapper-online/"
            className="inline-flex items-center h-11 px-5 rounded-[60px] border border-[#d5deea]/40 text-[12px] tracking-[0.15em] uppercase"
          >
            Read the online guide
          </Link>
        </div>
      </section>

      <article className="lg:px-[80px] px-[24px] py-[70px] max-w-[860px] text-[#152238] space-y-10 text-[15px] leading-[1.7]">
        <section>
          <h2 className="text-2xl font-medium">What this site is for</h2>
          <p className="mt-3">
            This address is the public home of the LandPlot Mapper browser tool.
            Use it when someone sends a coordinate table and you need to see the
            plot, check the area, and keep a copy. The Android app is on Google
            Play. The Windows app is a one-PC license from Dremu&apos;s App.
            Those downloads stay on the catalog site. The working map lives here.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-medium">Set the coordinate system first</h2>
          <p className="mt-3">
            Phone GPS is usually WGS 84 latitude and longitude. Many Ethiopian
            plans use Adindan / UTM zone 37N, with easting and northing in
            metres. If you pick the wrong system, the plot still draws, but it
            lands in the wrong place and the area can shift. Choose the system
            before you type or paste the corners.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-medium">A normal plot, start to finish</h2>
          <ol className="mt-3 list-decimal pl-5 space-y-2">
            <li>Open the mapper and choose New plot.</li>
            <li>Set the coordinate system that matches the numbers you were given.</li>
            <li>Enter corners, paste a table, import a file, or draw on the map.</li>
            <li>Review area, perimeter, and side lengths.</li>
            <li>Add notes or pictures if the plot needs them, then save.</li>
            <li>Export a PDF, KML, KMZ, or plot package when the work must leave this browser.</li>
          </ol>
        </section>

        <section>
          <h2 className="text-2xl font-medium">What stays on the device</h2>
          <p className="mt-3">
            Drafts and saved plots stay in this browser on this device. Clearing
            site data, switching browsers, or using a private window can hide
            that work. Export a file when the plot matters. Picture-to-coordinates
            sends the picture to our server so the table can be read. The privacy
            policy explains ads, cookies, and contact messages.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-medium">Not a legal survey</h2>
          <p className="mt-3">
            LandPlot Mapper is a field notebook for planning and record-keeping.
            Accuracy depends on the coordinates or GPS you supply. Use a licensed
            surveyor for legal boundaries.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-medium">Field guides</h2>
          <ul className="mt-4 space-y-3">
            {mapperGuides.map((guide) => (
              <li key={guide.slug}>
                <Link href={`/guides/${guide.slug}/`} className="underline">
                  {guide.title}
                </Link>
                <p className="text-[14px] text-[#152238]/80">{guide.description}</p>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="text-2xl font-medium">Ads, privacy, and contact</h2>
          <p className="mt-3">
            Ads support the free online mapper. Read the{" "}
            <Link href="/privacy/" className="underline">
              privacy policy
            </Link>
            ,{" "}
            <Link href="/terms/" className="underline">
              terms
            </Link>
            ,{" "}
            <Link href="/about/" className="underline">
              about
            </Link>
            , and{" "}
            <Link href="/contact/" className="underline">
              contact
            </Link>{" "}
            pages. Questions: {CONTACT_EMAIL} or Telegram {CONTACT_TELEGRAM}. The
            catalog, Windows download, and other apps remain at{" "}
            <a href="https://dremuafk.github.io/dremus-app/" className="underline">
              dremuafk.github.io/dremus-app
            </a>
            .
          </p>
        </section>
      </article>
    </InnerPageShell>
  );
}
