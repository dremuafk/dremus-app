/**
 * Structured LandPlot report PDF — text/tables/images via jsPDF.
 * Avoids full-page html2canvas screenshots that mis-render maps.
 */

export type ReportPdfVertex = {
  name: string;
  enteredX: number;
  enteredY: number;
  latitude: number;
  longitude: number;
};

export type ReportPdfSide = {
  label: string;
  meters: number;
};

export type ReportPdfMap = {
  label: string;
  dataUrl: string;
};

export type ReportPdfInput = {
  title: string;
  referenceNumber?: string;
  notes?: string;
  crsLabel: string;
  geographic: boolean;
  areaSquareMeters: number | null;
  perimeterMeters: number | null;
  pointCount: number;
  vertices: ReportPdfVertex[];
  sides: ReportPdfSide[];
  maps: ReportPdfMap[];
  pictures: string[];
  logoDataUrl?: string;
};

function fmt(n: number, digits: number) {
  return Number.isFinite(n) ? n.toFixed(digits) : "—";
}

export async function buildReportPdfBlob(
  input: ReportPdfInput,
): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 12;
  const ink: [number, number, number] = [31, 78, 95];
  const muted: [number, number, number] = [100, 100, 100];
  let y = margin;

  const ensureSpace = (need: number) => {
    if (y + need <= pageH - margin - 12) return;
    stampFooter();
    pdf.addPage();
    y = margin;
  };

  const stampFooter = () => {
    const fy = pageH - 10;
    try {
      if (input.logoDataUrl?.startsWith("data:")) {
        const fmtLogo = input.logoDataUrl.includes("image/jpeg")
          ? "JPEG"
          : "PNG";
        pdf.addImage(input.logoDataUrl, fmtLogo, margin, fy - 6, 6, 6);
      }
    } catch {
      /* optional */
    }
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(...ink);
    pdf.text("LandPlot Mapper", margin + 8, fy - 1.5);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(...muted);
    pdf.text("dremuafk.github.io", pageW - margin, fy - 1.5, {
      align: "right",
    });
  };

  // —— Title ——
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(...ink);
  pdf.text("LandPlot Mapper", pageW / 2, y, { align: "center" });
  y += 7;
  pdf.setFontSize(16);
  pdf.text(`Report for ${input.title}`, pageW / 2, y, { align: "center" });
  y += 6;
  if (input.referenceNumber) {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    pdf.setTextColor(...muted);
    pdf.text(input.referenceNumber, pageW / 2, y, { align: "center" });
    y += 6;
  }
  y += 2;

  // —— Details ——
  ensureSpace(28);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(...ink);
  pdf.text("Plot details", margin, y);
  y += 5;
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(40, 40, 40);
  const area =
    input.areaSquareMeters != null
      ? `${input.areaSquareMeters.toFixed(2)} m² (${(
          input.areaSquareMeters / 10000
        ).toFixed(4)} ha)`
      : "—";
  const peri =
    input.perimeterMeters != null
      ? `${input.perimeterMeters.toFixed(2)} m`
      : "—";
  const detailLines = [
    `Coordinate system: ${input.crsLabel}`,
    `Area: ${area}`,
    `Perimeter: ${peri}`,
    `Points: ${input.pointCount}`,
    `Notes: ${input.notes?.trim() || "—"}`,
  ];
  for (const line of detailLines) {
    const wrapped = pdf.splitTextToSize(line, pageW - margin * 2);
    ensureSpace(wrapped.length * 4.2 + 1);
    pdf.text(wrapped, margin, y);
    y += wrapped.length * 4.2;
  }
  y += 3;

  // —— Coordinates table ——
  ensureSpace(20);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(...ink);
  pdf.text("Original coordinates", margin, y);
  y += 5;

  const xCols = input.geographic
    ? ["Point", "Longitude", "Latitude", "Lat", "Lon"]
    : ["Point", "Easting", "Northing", "Lat", "Lon"];
  const colW = [22, 38, 38, 32, 32];
  const rowH = 5.2;

  const drawHeader = () => {
    pdf.setFillColor(31, 78, 95);
    pdf.rect(margin, y - 3.5, pageW - margin * 2, rowH, "F");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.setTextColor(255, 255, 255);
    let x = margin + 1;
    xCols.forEach((h, i) => {
      pdf.text(h, x, y);
      x += colW[i];
    });
    y += rowH;
  };

  drawHeader();
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(30, 30, 30);

  for (const v of input.vertices) {
    ensureSpace(rowH + 2);
    if (y > pageH - margin - 18) {
      stampFooter();
      pdf.addPage();
      y = margin;
      drawHeader();
      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(30, 30, 30);
    }
    const cells = [
      v.name,
      input.geographic ? fmt(v.enteredX, 8) : fmt(v.enteredX, 4),
      input.geographic ? fmt(v.enteredY, 8) : fmt(v.enteredY, 4),
      fmt(v.latitude, 6),
      fmt(v.longitude, 6),
    ];
    let x = margin + 1;
    cells.forEach((c, i) => {
      pdf.text(String(c), x, y);
      x += colW[i];
    });
    y += rowH;
  }
  y += 4;

  // —— Side lengths ——
  if (input.sides.length) {
    ensureSpace(16);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.setTextColor(...ink);
    pdf.text("Side lengths", margin, y);
    y += 5;
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(30, 30, 30);
    for (const s of input.sides) {
      ensureSpace(5);
      pdf.text(`${s.label}: ${s.meters.toFixed(2)} m`, margin, y);
      y += 4.5;
    }
    y += 3;
  }

  // —— Map views ——
  if (input.maps.length) {
    ensureSpace(12);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.setTextColor(...ink);
    pdf.text("Map views", margin, y);
    y += 5;

    const gap = 3;
    const mapW = (pageW - margin * 2 - gap) / 2;
    const mapH = 52;

    for (let i = 0; i < input.maps.length; i++) {
      const m = input.maps[i];
      const col = i % 2;
      if (col === 0) ensureSpace(mapH + 10);
      const x = margin + col * (mapW + gap);
      const startY = y;

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8);
      pdf.setTextColor(...ink);
      pdf.text(m.label, x, startY);

      if (m.dataUrl.startsWith("data:")) {
        try {
          const fmtImg = m.dataUrl.includes("image/jpeg") ? "JPEG" : "PNG";
          pdf.addImage(
            m.dataUrl,
            fmtImg,
            x,
            startY + 2,
            mapW,
            mapH,
            undefined,
            "FAST",
          );
        } catch {
          pdf.setDrawColor(200);
          pdf.rect(x, startY + 2, mapW, mapH);
        }
      }

      if (col === 1 || i === input.maps.length - 1) {
        y = startY + mapH + 8;
      }
    }
  }

  stampFooter();

  // —— Pictures ——
  if (input.pictures.length) {
    pdf.addPage();
    y = margin;
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(14);
    pdf.setTextColor(...ink);
    pdf.text("Pictures", margin, y);
    y += 8;

    const pics = input.pictures.filter(Boolean);
    if (pics.length === 1) {
      const boxW = pageW - margin * 2;
      const boxH = pageH - margin * 2 - 20;
      try {
        pdf.addImage(pics[0], "JPEG", margin, y, boxW, boxH, undefined, "FAST");
      } catch {
        try {
          pdf.addImage(pics[0], "PNG", margin, y, boxW, boxH, undefined, "FAST");
        } catch {
          /* skip */
        }
      }
      stampFooter();
    } else {
      const cols = pics.length === 2 ? 1 : 2;
      const rows = pics.length === 2 ? 2 : 2;
      const gapP = 4;
      const cellW = (pageW - margin * 2 - gapP * (cols - 1)) / cols;
      const cellH = (pageH - margin - 20 - y - gapP * (rows - 1)) / rows;
      pics.slice(0, 4).forEach((src, i) => {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const x = margin + c * (cellW + gapP);
        const yy = y + r * (cellH + gapP);
        try {
          pdf.addImage(src, "JPEG", x, yy, cellW, cellH, undefined, "FAST");
        } catch {
          try {
            pdf.addImage(src, "PNG", x, yy, cellW, cellH, undefined, "FAST");
          } catch {
            /* skip */
          }
        }
      });
      stampFooter();
      // Extra picture pages (groups of 4)
      for (let i = 4; i < pics.length; i += 4) {
        pdf.addPage();
        y = margin;
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(12);
        pdf.setTextColor(...ink);
        pdf.text("Pictures (continued)", margin, y);
        y += 8;
        const group = pics.slice(i, i + 4);
        group.forEach((src, j) => {
          const c = j % 2;
          const r = Math.floor(j / 2);
          const x = margin + c * (cellW + gapP);
          const yy = y + r * (cellH + gapP);
          try {
            pdf.addImage(src, "JPEG", x, yy, cellW, cellH, undefined, "FAST");
          } catch {
            try {
              pdf.addImage(src, "PNG", x, yy, cellW, cellH, undefined, "FAST");
            } catch {
              /* skip */
            }
          }
        });
        stampFooter();
      }
    }
  }

  return pdf.output("blob");
}
