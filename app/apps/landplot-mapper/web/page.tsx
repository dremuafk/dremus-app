import MapperMovedNotice from "@/app/components/MapperMovedNotice";
import MapperPublicHelp from "@/app/components/landplot-web/MapperPublicHelp";
import { mapperMovedOffGithub } from "@/lib/mapper-online";
import LandPlotWebLoader from "./LandPlotWebLoader";

/** Heavy map/PDF code loads only on this route via client dynamic import. */
export default function LandPlotWebPage() {
  if (mapperMovedOffGithub()) {
    return <MapperMovedNotice />;
  }
  return (
    <>
      <LandPlotWebLoader />
      <MapperPublicHelp />
    </>
  );
}
