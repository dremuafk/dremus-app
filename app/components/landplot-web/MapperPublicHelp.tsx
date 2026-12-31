import Link from "next/link";

/** Crawlable help under the online mapper so the tool URL is not an empty app shell. */
export default function MapperPublicHelp() {
  return (
    <section className="bg-[#f7f5f2] text-[#1f4e5f] px-5 pt-10 pb-40 border-t border-[#d9e4e8]">
      <div className="mx-auto max-w-[760px] space-y-4 text-[15px] leading-[1.7]">
        <h1 className="text-[22px] font-medium">LandPlot Mapper online</h1>
        <p>
          Site documents:{" "}
          <Link href="/guides/" className="underline">
            guides
          </Link>
          {", "}
          <Link href="/about/" className="underline">
            about
          </Link>
          {", "}
          <Link href="/contact/" className="underline">
            contact
          </Link>
          {", "}
          <Link href="/privacy/" className="underline">
            privacy
          </Link>
          {", "}
          <Link href="/terms/" className="underline">
            terms
          </Link>
          .
        </p>
        <p>
          This browser tool records a land plot from coordinates, a drawing, or an
          imported Excel, CSV, KML, or KMZ file. It measures area, perimeter, and
          side lengths, then builds a map report you can share. Plots stay in this
          browser unless you export a file.
        </p>
        <p>
          Set the coordinate system before you type. Phone GPS is usually WGS 84
          latitude and longitude. Many Ethiopian plans use Adindan / UTM zone 37N.
          LandPlot Mapper is a field notebook, not a licensed survey.
        </p>
        <p>
          Step-by-step notes:{" "}
          <Link href="/guides/use-landplot-mapper-online/" className="underline">
            use the online mapper
          </Link>
          {", "}
          <Link href="/guides/record-a-land-plot/" className="underline">
            record a plot
          </Link>
          {", "}
          <Link href="/guides/ethiopia-coordinate-systems/" className="underline">
            Ethiopia coordinate systems
          </Link>
          . Ads support this free web tool. See the{" "}
          <Link href="/privacy/" className="underline">
            privacy policy
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
