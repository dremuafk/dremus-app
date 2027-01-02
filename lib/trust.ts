/** Published checksum of LandPlotMapper-Setup-1.0.10.exe (SHA-256). */
export const LANDPLOT_INSTALLER_SHA256 =
  "94DF6B21E5B5C07A882C0BD2A31B75571FC4C26DBF67CC348FD335099BE598B6";

export const LANDPLOT_INSTALLER_FILE = "LandPlotMapper-Setup-1.0.10.exe";

export const LANDPLOT_SYSTEM_REQUIREMENTS = [
  "Windows 10 or Windows 11, 64-bit",
  "About 200 MB free disk space",
  "Internet once to download and activate with a phrase code or trial file",
  "After activation the PC app works offline on that computer",
];

export const LANDPLOT_CHANGELOG = [
  {
    version: "1.0.10",
    date: "2027-01",
    notes: [
      "An ended license can be extended on the same PC without downloading again",
      "A renewal phrase works only on the computer that requested it",
    ],
  },
  {
    version: "1.0.9",
    date: "2027-01",
    notes: [
      "Trial phrases activate automatically after download and install",
      "License checks run at startup and once an hour while the app is open",
    ],
  },
  {
    version: "1.0.3",
    date: "2026-12",
    notes: [
      "PDF reports now show whether they were generated from Windows, Android, iPhone, or Online",
    ],
  },
  {
    version: "1.0.0",
    date: "2026-12",
    notes: [
      "First public Windows installer, Android app, and browser tool",
      "Coordinate entry, map drawing, Excel/CSV/KML/KMZ import",
      "Area, perimeter, pictures, and PDF map reports",
      "Country search list, UTM zone detect that keeps the current datum, and export ads on the web mapper",
    ],
  },
];
