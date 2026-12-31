export default function Loading() {
  return (
    <div
      className="min-h-[100dvh] flex items-center justify-center text-[14px]"
      style={{ background: "#F7F5F2", color: "#1F4E5F" }}
    >
      <div className="max-w-[36rem] px-6 text-center space-y-3">
        <p>Loading LandPlot Mapper…</p>
        <p className="text-[13px] leading-relaxed opacity-80">
          Enter plot coordinates, import Excel or KML, measure area, and export a
          map report in the browser.
        </p>
      </div>
    </div>
  );
}
