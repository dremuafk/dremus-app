import MapperPublicHelp from "@/app/components/landplot-web/MapperPublicHelp";
import LandPlotWebLoader from "./LandPlotWebLoader";

/** Heavy map/PDF code loads only on this route via client dynamic import. */
export default function LandPlotWebPage() {
  return (
    <>
      <LandPlotWebLoader />
      <MapperPublicHelp />
    </>
  );
}
