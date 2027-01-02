export type GuideSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
};

export type Guide = {
  slug: string;
  title: string;
  description: string;
  eyebrow: string;
  intro: string;
  sections: GuideSection[];
};

export const guides: Guide[] = [
  {
    slug: "record-a-land-plot",
    title: "How to record a land plot from coordinates",
    description:
      "A field guide for entering plot corners, closing the boundary, and checking area in LandPlot Mapper.",
    eyebrow: "LandPlot Mapper",
    intro:
      "A land plot in LandPlot Mapper is a closed ring of corners. You can type the corners, paste a table, or tap them on the map. The same steps work on Android, Windows, and the online mapper.",
    sections: [
      {
        heading: "Collect the corners in walking order",
        paragraphs: [
          "Write each corner in the order you walk the boundary. If you skip around the plot, the sides cross and the area figure is wrong. A simple rectangle needs four corners. An L-shaped yard needs every change of direction, not only the four outer extremes.",
          "Keep one notebook line per corner: a short name, then the two numbers. If the crew uses peg numbers, keep those names. LandPlot Mapper can show the same labels on the sketch and in the report.",
        ],
      },
      {
        heading: "Choose the coordinate system before you type",
        paragraphs: [
          "Latitude and longitude look different from UTM easting and northing. A UTM easting near 472000 is not a longitude. If the numbers came from a total station or a local plan, they are usually projected metres, often Adindan / UTM zone 37N in central Ethiopia.",
          "In the mapper, set the coordinate system first, then enter or paste the table. If you pick the wrong system, the plot still draws, but it lands in the wrong place on the satellite map and the area can shift.",
        ],
        bullets: [
          "Phone GPS and most map apps: WGS 84 geographic, latitude then longitude.",
          "Many Ethiopian cadastral sheets: Adindan / UTM zone 37N, easting then northing.",
          "Western Ethiopia often uses UTM zone 36N. The far east can use zone 38N.",
        ],
      },
      {
        heading: "Enter, paste, or draw",
        paragraphs: [
          "Type each corner, or paste a table from Excel, WhatsApp, or a field book. The paste reader looks for two numbers on each line. Extra words such as “corner” or “P3” stay as labels when the line still has a usable pair of numbers.",
          "If you have no table, open the map, choose Draw plot, and tap each corner. Close the shape when you return to the first peg. You can still edit a corner after drawing if one tap landed off the boundary.",
        ],
      },
      {
        heading: "Check the sketch before you save",
        paragraphs: [
          "Look at the sketch, not only the number list. Sides should follow the land, with no bow-tie crossing. Walk the side lengths. A 12 m frontage that suddenly reads 120 m usually means a missing decimal or a swapped easting and northing.",
          "Area is shown in square metres and hectares. Treat it as a field record. For a legal boundary or a title dispute, a licensed surveyor still has to measure the land.",
        ],
      },
      {
        heading: "Save notes while the visit is fresh",
        paragraphs: [
          "Add the owner name, kebele, crop, and anything that will matter later: a shared wall, a seasonal stream, a neighbour who was present. Photos of pegs and access roads help when you open the plot months later.",
          "Saved plots stay on that device or browser unless you export a file. If you switch phones, export first.",
        ],
      },
    ],
  },
  {
    slug: "import-excel-csv-kml-kmz",
    title: "Import Excel, CSV, KML, or KMZ plot files",
    description:
      "How to bring spreadsheet points and Google Earth boundaries into LandPlot Mapper without mixing columns.",
    eyebrow: "LandPlot Mapper",
    intro:
      "Most office files already hold the corners. LandPlot Mapper can read Excel, CSV, KML, and KMZ so you do not retype a long traverse. The file still needs a clear pair of coordinates on each row.",
    sections: [
      {
        heading: "Prepare a spreadsheet the reader can follow",
        paragraphs: [
          "Use one row per corner. Put the first coordinate in one column and the second coordinate in the next. A name column is useful. A header row such as Name, Easting, Northing is fine.",
          "Do not merge cells. Do not put both numbers in one cell. If easting and northing are swapped, the plot will not sit on the map. After import, open the sketch and confirm the shape matches the field sketch.",
        ],
        bullets: [
          "CSV: comma or semicolon separated, UTF-8 if names use Amharic.",
          "Excel: save as .xlsx. Keep the corners on the first sheet if you can.",
          "Empty rows at the bottom are ignored. A totals row with no coordinates is ignored.",
        ],
      },
      {
        heading: "KML and KMZ from Google Earth",
        paragraphs: [
          "A polygon drawn in Google Earth stores longitude and latitude in WGS 84. Export the place as KML, or as KMZ if Earth packs extra files. In LandPlot Mapper, import that file and review the ring before you save.",
          "Earth polygons sometimes repeat the first point at the end. The mapper can close the ring. If the file holds several polygons, check which one you meant to keep.",
        ],
      },
      {
        heading: "Pictures of a coordinate table",
        paragraphs: [
          "The online mapper can read a photo of a printed table. Use a straight, well-lit picture. The whole table should be in frame, with numbers large enough to read. A crumpled sheet or a photo taken at a steep angle often drops a digit.",
          "Always compare the recognised numbers with the paper. Picture reading is a helper, not a survey check.",
        ],
      },
      {
        heading: "After the file opens",
        paragraphs: [
          "Confirm the coordinate system. A KML file is geographic. An Excel sheet from a local survey is often UTM. Then check area, side lengths, and the map position. Save only after those three checks.",
        ],
      },
    ],
  },
  {
    slug: "ethiopia-coordinate-systems",
    title: "Ethiopia coordinate systems used in the field",
    description:
      "WGS 84, Adindan, and UTM zones 36N, 37N, and 38N — how to tell which numbers you were given.",
    eyebrow: "LandPlot Mapper",
    intro:
      "Survey notes in Ethiopia often mix map latitude with UTM metres. LandPlot Mapper can work in both families. The job is to name the system that produced the numbers, then keep that system for the whole plot.",
    sections: [
      {
        heading: "WGS 84 geographic",
        paragraphs: [
          "This is latitude and longitude on the WGS 84 datum, the same family phones and Google maps use. Latitude in Ethiopia is a small number, roughly 3 to 15. Longitude is roughly 33 to 48. If both numbers have a decimal point and sit in those ranges, you are almost certainly looking at geographic coordinates.",
          "Write latitude first unless the source clearly labels longitude first. A swapped pair can throw the plot into the sea or another country.",
        ],
      },
      {
        heading: "UTM zones over Ethiopia",
        paragraphs: [
          "UTM splits the country into north-south strips. Ethiopia mainly uses zones 36N, 37N, and 38N. Easting is a six-digit metre value, often near 200000 to 800000. Northing is a seven-digit metre value, often above 300000 in the north of the country and lower toward the south.",
          "Addis Ababa and most central work sit in zone 37N. Western lowlands often sit in 36N. The eastern edge can fall in 38N. If you pick the neighbouring zone, the plot shifts by hundreds of kilometres.",
        ],
      },
      {
        heading: "Adindan and WGS 84",
        paragraphs: [
          "Older Ethiopian plans often use the Adindan datum. Newer GPS work often uses WGS 84. The easting and northing can look similar, but the same pair of numbers is not the same point on the ground.",
          "LandPlot Mapper includes Adindan / UTM 36N, 37N, and 38N, Adindan geographic, and the matching WGS 84 systems. If the sheet names Adindan, choose Adindan. If a phone collected the points, choose WGS 84 unless the surveyor says otherwise.",
        ],
        bullets: [
          "Adindan / UTM zone 37N — EPSG:20137",
          "Adindan / UTM zone 36N — EPSG:20136",
          "Adindan / UTM zone 38N — EPSG:20138",
          "Adindan geographic — EPSG:4201",
          "WGS 84 / UTM zone 37N — EPSG:32637",
          "WGS 84 geographic — EPSG:4326",
        ],
      },
      {
        heading: "A practical check",
        paragraphs: [
          "After you enter the plot, look at the satellite map. The sketch should sit on the land you visited. If it sits in a lake, a neighbouring town, or another zone, stop and change the coordinate system before you trust the area.",
          "These tools help you record a visit. They do not replace a licensed survey when the result will be used for title, court, or a formal subdivision.",
        ],
      },
    ],
  },
  {
    slug: "measure-area-and-export-report",
    title: "Measure plot area and export a map report",
    description:
      "How LandPlot Mapper calculates area and perimeter, and what to include in a shareable PDF report.",
    eyebrow: "LandPlot Mapper",
    intro:
      "Once the ring is closed, the mapper measures area, perimeter, and each side. The report puts those numbers next to the map so a client or colleague can read the visit without opening the app.",
    sections: [
      {
        heading: "What the area number means",
        paragraphs: [
          "Area is the space inside the closed boundary, reported in square metres and hectares. Perimeter is the length of the boundary. Side lengths help you compare the sketch with a tape or a neighbour’s fence.",
          "A plot with a missing corner looks smaller than the land. A crossed boundary can look tidy in the table and still be wrong. Always look at the drawing.",
        ],
      },
      {
        heading: "Units people actually ask for",
        paragraphs: [
          "Field notes in Ethiopia often ask for square metres and hectares. 10,000 square metres is one hectare. If a client quotes a local unit, convert after you trust the square-metre figure, and write both numbers on the report.",
        ],
      },
      {
        heading: "Build a report someone else can use",
        paragraphs: [
          "A useful report names the plot, shows the map, lists the corners, and states the coordinate system. Add the visit date and a short note if a corner was estimated. Photos help when the map tiles are out of date.",
          "The PDF is a field record. It is not a cadastral certificate. Say so if you share it with a buyer or a lender.",
        ],
      },
      {
        heading: "Keep a copy of the file",
        paragraphs: [
          "Export KML, KMZ, or a plot package if you need to open the same corners on another computer. Email or Telegram the file. Do not rely on one phone battery for the only copy of a day’s work.",
        ],
      },
    ],
  },
  {
    slug: "use-landplot-mapper-online",
    title: "Use LandPlot Mapper in the browser",
    description:
      "Open the free online mapper, enter or import corners, save plots in the browser, and export a report.",
    eyebrow: "Web tool",
    intro:
      "The online mapper runs in a modern browser. You do not install Windows software to try a plot. Saved plots stay in that browser on that device.",
    sections: [
      {
        heading: "Open the mapper",
        paragraphs: [
          "Open https://landplot-mapper.pages.dev/apps/landplot-mapper/web/, or choose Use online on the LandPlot Mapper catalog page. Wait until the map tiles appear. On a slow connection the first load takes longer because the map library has to arrive.",
          "On iPhone, open the page in Safari if you want a Home Screen shortcut. In-app browsers inside Telegram or WhatsApp often block Add to Home Screen.",
        ],
      },
      {
        heading: "Work a plot from start to finish",
        paragraphs: [
          "Choose New plot. Set the coordinate system. Enter corners, paste a table, import a file, or draw on the map. Review area and side lengths. Add notes if you need them. Save the plot.",
          "Open Saved to return to earlier work. Home returns you to the map. Settings holds language and similar choices.",
        ],
      },
      {
        heading: "Where the data lives",
        paragraphs: [
          "The browser keeps drafts and saved plots on the device. Clearing site data, switching browsers, or using a private window can hide or remove that work. Export a file when the plot matters.",
          "The online tool shows ads. Ads help keep the browser version free to try. The privacy policy explains what the ad networks may use.",
        ],
      },
      {
        heading: "When to use Android or Windows instead",
        paragraphs: [
          "Use Android when you are walking the land and want GPS in your pocket. Use Windows when you work at a desk, need the licensed offline PC app, and want files on that computer. The online mapper is the fastest way to check a table someone sent you.",
        ],
      },
    ],
  },
  {
    slug: "install-landplot-mapper",
    title: "Install LandPlot Mapper on Android, Windows, or iPhone",
    description:
      "Google Play install, Windows phrase activation, and the iPhone Home Screen shortcut for LandPlot Mapper.",
    eyebrow: "Install",
    intro:
      "LandPlot Mapper is available as an Android app, a Windows desktop app, and a browser tool. Pick the install that matches how you work. The plot idea is the same on each one.",
    sections: [
      {
        heading: "Android",
        paragraphs: [
          "Install LandPlot Mapper from Google Play. Open the app, allow location if you want GPS, and create a plot from coordinates or from the map. Android is the field notebook: you can record corners while you stand on the peg.",
          "Updates arrive through Play. Keep the app current before a long field week so you are not debugging an old build on site.",
        ],
      },
      {
        heading: "Windows",
        paragraphs: [
          "Download the Windows installer from the LandPlot Mapper page. The PC app needs a phrase code for that computer. After activation it works offline, which matters in offices with unreliable internet.",
          "Request a one-month trial phrase on the download window and use it within 5 minutes. For a full license, pay by email or Telegram and send the receipt screenshot on the app page. Keep the trial activation file in Downloads so the app can activate the trial automatically. If the license ends, request a new phrase in the installed app. That renewal phrase works only on the same PC. You do not need to download again. A paid phrase is entered once in the app. A phrase is a one-PC license unless extra seats were issued. Copying the install to another computer needs another seat.",
        ],
      },
      {
        heading: "iPhone and iPad",
        paragraphs: [
          "There is no separate App Store build in this catalog. On iPhone, open the online mapper in Safari, tap Share, then Add to Home Screen. The shortcut opens the mapper like an app. Plots stay in that Safari web app.",
          "If Share does not show Add to Home Screen, you are probably inside another app’s browser. Copy the address into Safari and try again.",
        ],
      },
      {
        heading: "Before a field day",
        paragraphs: [
          "Open a saved plot, confirm the coordinate system, and export yesterday’s work. Charge the phone. If you will be offline, open the map area once while you still have signal so tiles can cache.",
        ],
      },
    ],
  },
  {
    slug: "build-a-cv-with-smart-cv",
    title: "Build and export a CV with Smart CV",
    description:
      "How to draft a resume on Android with Smart CV, keep more than one profile, and export a PDF.",
    eyebrow: "Smart CV",
    intro:
      "Smart CV is an Android resume builder. It is meant for people who need a clean PDF quickly, including when the network is down. Your profiles stay on the phone.",
    sections: [
      {
        heading: "Start from a template, then fill the facts",
        paragraphs: [
          "Open Smart CV and pick a template that matches the job. A formal template suits office and NGO roles. A simpler template is easier to scan on a phone.",
          "Fill contact details first, then experience, education, and skills. Short bullets beat long paragraphs. Put the most recent job first unless a form asks for another order.",
        ],
      },
      {
        heading: "Keep more than one profile",
        paragraphs: [
          "A surveyor CV and a general office CV should not share the same emphasis. Save separate profiles so you can change the headline and skills without rewriting the whole history.",
        ],
      },
      {
        heading: "Export and send the PDF",
        paragraphs: [
          "Preview the pages before you export. Check spelling of names, phone numbers, and dates. Then export the PDF and send it from the phone. Open the PDF yourself once, on the same phone, before you send it to an employer.",
        ],
      },
      {
        heading: "Cover letters",
        paragraphs: [
          "If the listing asks for a letter, write a short one that names the role and one relevant result. Do not paste the whole CV into the letter. Smart CV can keep the letter with the same profile.",
        ],
      },
    ],
  },
];

export function guideBySlug(slug: string): Guide | undefined {
  return guides.find((guide) => guide.slug === slug);
}
