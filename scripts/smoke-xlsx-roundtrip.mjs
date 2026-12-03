import XLSX from "xlsx";

const markerPayload = {
  name: "Test Plot",
  referenceNumber: "R1",
  notes: "hello",
  settings: {
    version: 1,
    datumFamily: "wgs84",
    projection: "utm",
    utmZone: 37,
    hemisphere: "north",
    transformationId: null,
    linearUnit: "meters",
  },
  points: [
    { name: "P1", x: 500000, y: 1000000 },
    { name: "P2", x: 500100, y: 1000000 },
    { name: "P3", x: 500100, y: 1000100 },
  ],
  fillColor: 0x661f4e5f,
  strokeColor: 0xff1f4e5f,
};

const rows = [
  ["Test Plot"],
  ["Source: WGS 84 UTM zone 37N"],
  ["Output: WGS 84 geographic, EPSG:4326"],
  ["Area m2: 100"],
  ["Perimeter m: 40"],
  ["Notes: hello"],
  ["Reference: R1"],
  [`LandPlot: ${JSON.stringify(markerPayload)}`],
  ["Point", "Easting", "Northing", "Latitude", "Longitude"],
  ["P1", 500000, 1000000, 9.0, 38.0],
  ["P2", 500100, 1000000, 9.0, 38.1],
  ["P3", 500100, 1000100, 9.1, 38.1],
];

const ws = XLSX.utils.aoa_to_sheet(rows);
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, "Coordinates");
const out = XLSX.write(wb, { type: "array", bookType: "xlsx" });
const re = XLSX.read(out, { type: "array" });
const sheet = re.Sheets[re.SheetNames[0]];
const aoa = XLSX.utils.sheet_to_json(sheet, {
  header: 1,
  raw: false,
  defval: "",
});
const marker = aoa.find((r) => String(r[0] || "").includes("LandPlot:"));
const header = aoa.find((r) => String(r[0] || "").toLowerCase() === "point");
if (!marker || !header) {
  console.error("FAIL", { marker: !!marker, header });
  process.exit(1);
}
console.log("ok", {
  sheets: re.SheetNames,
  header: header.slice(0, 5),
  bytes: out.length,
});
