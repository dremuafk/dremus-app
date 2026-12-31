"use client";

import DeferredAdsterraSocialBar from "@/app/components/DeferredAdsterraSocialBar";

/** Loads Adsterra only while the online LandPlot Mapper is open. */
export default function MapperAdRuntime() {
  return <DeferredAdsterraSocialBar />;
}
