/**
 * Structured LandPlot report PDF matching the on-screen report layout:
 * title → coords | details+sides → 2×3 map grid → footer → picture pages.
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
  /** Intrinsic pixels — used to avoid stretching in the PDF. */
  widthPx?: number;
  heightPx?: number;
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
  picturesCount?: number;
  vertices: ReportPdfVertex[];
  sides: ReportPdfSide[];
  maps: ReportPdfMap[];
  pictures: string[];
  logoDataUrl?: string;
  sourceCaption?: string;
};

function fmt(n: number, digits: number) {
  return Number.isFinite(n) ? n.toFixed(digits) : "—";
}

function chunkPictures(pics: string[]): string[][] {
  if (!pics.length) return [];
  if (pics.length <= 2) return [pics];
  const pages: string[][] = [];
  for (let i = 0; i < pics.length; i += 4) {
    pages.push(pics.slice(i, i + 4));
  }
  return pages;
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
  const margin = 10;
  const ink: [number, number, number] = [31, 78, 95];
  const muted: [number, number, number] = [100, 100, 100];
  const line: [number, number, number] = [226, 221, 212];
  const usableW = pageW - margin * 2;
  const gap = 3;
  const colW = (usableW - gap) / 2;
  let y = margin;

  const stampFooter = () => {
    const fy = pageH - 9;
    pdf.setDrawColor(...line);
    pdf.setLineWidth(0.2);
    pdf.line(margin, fy - 5, pageW - margin, fy - 5);
    try {
      if (input.logoDataUrl?.startsWith("data:")) {
        const fmtLogo = input.logoDataUrl.includes("image/jpeg")
          ? "JPEG"
          : "PNG";
        pdf.addImage(input.logoDataUrl, fmtLogo, margin, fy - 3.5, 5.5, 5.5);
      }
    } catch {
      /* optional */
    }
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(...ink);
    pdf.text("LandPlot Mapper", margin + 7, fy);
    const source = (input.sourceCaption || "").trim();
    if (source) {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.text(source, margin + 44, fy);
    }
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(...muted);
    pdf.text("landplot-mapper.pages.dev", pageW - margin, fy, { align: "right" });
  };

  const drawRoundedBox = (
    x: number,
    top: number,
    w: number,
    h: number,
  ) => {
    pdf.setDrawColor(...line);
    pdf.setFillColor(255, 255, 255);
    pdf.setLineWidth(0.3);
    pdf.roundedRect(x, top, w, h, 1.5, 1.5, "FD");
  };

  // —— Title ——
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(...ink);
  pdf.text("LandPlot Mapper", pageW / 2, y + 2, { align: "center" });
  y += 7;
  pdf.setFontSize(16);
  pdf.text(`Report for ${input.title}`, pageW / 2, y + 2, { align: "center" });
  y += 7;
  if (input.referenceNumber) {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    pdf.setTextColor(...muted);
    pdf.text(input.referenceNumber, pageW / 2, y + 1, { align: "center" });
    y += 5;
  }
  y += 3;

  // —— Full-width coordinates (every point — PDF cannot scroll) ——
  const coordTitleH = 6;
  const headH = 6;
  const nVerts = Math.max(input.vertices.length, 1);
  // Shrink rows slightly when there are many points so more fit per page.
  const rowH = nVerts > 40 ? 3.6 : nVerts > 24 ? 4.2 : 5;
  const xCols = input.geographic
    ? ["Pt", "Lon", "Lat", "WGS Lat", "WGS Lon"]
    : ["Pt", "East", "North", "Lat", "Lon"];
  const cW = [12, 22, 22, 22, 22].map((n) => (n / 100) * usableW);

  const drawCoordHeader = (tableX: number, tableTop: number, tableW: number) => {
    pdf.setFillColor(248, 250, 251);
    pdf.rect(tableX, tableTop, tableW, headH, "F");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    pdf.setTextColor(...ink);
    let cx = tableX + 1;
    xCols.forEach((h, i) => {
      pdf.text(h, cx, tableTop + headH - 1.8);
      cx += cW[i];
    });
  };

  const drawCoordRows = (
    verts: ReportPdfVertex[],
    tableX: number,
    tableTop: number,
    tableW: number,
  ) => {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(30, 30, 30);
    if (!verts.length) {
      pdf.text("No points", tableX + 1, tableTop + headH + rowH - 1.8);
      return;
    }
    verts.forEach((v, row) => {
      const cells = [
        v.name,
        input.geographic ? fmt(v.enteredX, 5) : fmt(v.enteredX, 2),
        input.geographic ? fmt(v.enteredY, 5) : fmt(v.enteredY, 2),
        fmt(v.latitude, 5),
        fmt(v.longitude, 5),
      ];
      const rowTop = tableTop + headH + row * rowH;
      let cx = tableX + 1;
      cells.forEach((c, i) => {
        pdf.text(String(c).slice(0, 16), cx, rowTop + rowH - 1.5);
        cx += cW[i];
      });
    });
    const dataRows = Math.max(verts.length, 1);
    const gridBottom = tableTop + headH + dataRows * rowH;
    pdf.setDrawColor(...line);
    pdf.setLineWidth(0.25);
    pdf.rect(tableX, tableTop, tableW, gridBottom - tableTop, "S");
    for (let r = 0; r <= dataRows; r++) {
      const ly = tableTop + headH + r * rowH;
      pdf.line(tableX, ly, tableX + tableW, ly);
    }
    let vx = tableX;
    for (let i = 0; i < cW.length - 1; i++) {
      vx += cW[i];
      pdf.line(vx, tableTop, vx, gridBottom);
    }
  };

  const footerReserve = 14;
  let vertIndex = 0;
  const allVerts = input.vertices;

  while (vertIndex < allVerts.length || (vertIndex === 0 && !allVerts.length)) {
    const spaceLeft = pageH - footerReserve - y - coordTitleH - 2;
    const rowsFit = Math.max(
      1,
      Math.floor((spaceLeft - headH) / rowH),
    );
    const chunk = allVerts.length
      ? allVerts.slice(vertIndex, vertIndex + rowsFit)
      : [];
    const chunkRows = Math.max(chunk.length, allVerts.length ? 0 : 1);
    const coordsH = coordTitleH + headH + chunkRows * rowH + 2;

    drawRoundedBox(margin, y, usableW, coordsH);
    pdf.setFillColor(240, 245, 247);
    pdf.rect(margin, y, usableW, coordTitleH, "F");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(...ink);
    const title =
      vertIndex === 0
        ? "Original coordinates"
        : `Original coordinates (continued)`;
    pdf.text(title, margin + 2, y + 4.2);

    const tableX = margin + 1;
    const tableW = usableW - 2;
    const tableTop = y + coordTitleH;
    drawCoordHeader(tableX, tableTop, tableW);
    drawCoordRows(chunk, tableX, tableTop, tableW);

    y += coordsH + 4;
    vertIndex += chunk.length || 1;

    if (vertIndex < allVerts.length) {
      stampFooter();
      pdf.addPage();
      y = margin;
    } else {
      break;
    }
  }

  // —— Details | side lengths ——
  const leftX = margin;
  const rightX = margin + colW + gap;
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
  const picCount = input.picturesCount ?? input.pictures.length;
  const detailLines = [
    input.crsLabel,
    `Area ${area}`,
    `Perimeter ${peri}`,
    `Points: ${input.pointCount}`,
    `Notes: ${input.notes?.trim() || "—"}`,
    `Pictures: ${
      picCount
        ? `${picCount}. They follow on the next page(s).`
        : "none attached"
    }`,
  ];

  const detailPad = 3;
  let detailInnerH = 0;
  const wrappedDetails: string[][] = [];
  for (let i = 0; i < detailLines.length; i++) {
    pdf.setFont("helvetica", i === 0 ? "bold" : "normal");
    const wrapped = pdf.splitTextToSize(
      detailLines[i],
      colW - detailPad * 2,
    ) as string[];
    wrappedDetails.push(wrapped);
    detailInnerH += wrapped.length * 4.2 + (i === 0 ? 1 : 0.5);
  }
  const detailsH = detailInnerH + detailPad * 2;

  const sideRowH = 5;
  const sidesHeaderH = 6;
  const sidesH =
    input.sides.length === 0
      ? sidesHeaderH + 8
      : sidesHeaderH + input.sides.length * sideRowH + 1;
  const metaH = Math.max(detailsH, sidesH);

  if (y + metaH + 8 > pageH - footerReserve) {
    stampFooter();
    pdf.addPage();
    y = margin;
  }

  const colTop = y;
  drawRoundedBox(leftX, colTop, colW, detailsH);
  let dy = colTop + detailPad + 3.5;
  wrappedDetails.forEach((wrapped, i) => {
    pdf.setFont("helvetica", i === 0 ? "bold" : "normal");
    pdf.setFontSize(i === 0 ? 9 : 8);
    pdf.setTextColor(
      i === 0 ? ink[0] : 40,
      i === 0 ? ink[1] : 40,
      i === 0 ? ink[2] : 40,
    );
    pdf.text(wrapped, leftX + detailPad, dy);
    dy += wrapped.length * 4.2 + (i === 0 ? 1 : 0.5);
  });

  drawRoundedBox(rightX, colTop, colW, sidesH);
  pdf.setFillColor(240, 245, 247);
  pdf.rect(rightX, colTop, colW, sidesHeaderH, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.setTextColor(...ink);
  pdf.text("Side lengths", rightX + 2, colTop + 4.2);

  const sidePadX = 1;
  const sideTableX = rightX + sidePadX;
  const sideTableW = colW - sidePadX * 2;
  const sideLabelW = sideTableW * 0.62;
  const sideGridTop = colTop + sidesHeaderH;
  const sideCount = Math.max(input.sides.length, 1);
  const sideGridBottom = sideGridTop + sideCount * sideRowH;

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(30, 30, 30);
  if (!input.sides.length) {
    pdf.setTextColor(...muted);
    pdf.text(
      "Need at least two points.",
      sideTableX + 1,
      sideGridTop + sideRowH - 1.6,
    );
  } else {
    input.sides.forEach((s, row) => {
      const rowTop = sideGridTop + row * sideRowH;
      const label = pdf.splitTextToSize(s.label, sideLabelW - 3) as string[];
      pdf.setTextColor(30, 30, 30);
      pdf.text(label[0], sideTableX + 1, rowTop + sideRowH - 1.6);
      pdf.text(`${s.meters.toFixed(2)} m`, sideTableX + sideTableW - 1, rowTop + sideRowH - 1.6, {
        align: "right",
      });
    });
  }

  pdf.setDrawColor(...line);
  pdf.setLineWidth(0.25);
  pdf.rect(sideTableX, sideGridTop, sideTableW, sideGridBottom - sideGridTop, "S");
  for (let r = 1; r < sideCount; r++) {
    const ly = sideGridTop + r * sideRowH;
    pdf.line(sideTableX, ly, sideTableX + sideTableW, ly);
  }
  pdf.line(
    sideTableX + sideLabelW,
    sideGridTop,
    sideTableX + sideLabelW,
    sideGridBottom,
  );

  y = colTop + metaH + 5;

  // —— Map grid (match CSS: 100 left span 2, 500/1k right, 1.5k full × 2 rows) ——
  const maps = input.maps.slice(0, 4);
  if (maps.length) {
    // Maps need a solid band — start a new page when little room remains.
    if (y > pageH - footerReserve - 90) {
      stampFooter();
      pdf.addPage();
      y = margin;
    }
    const avail = pageH - footerReserve - y;
    const row1 = Math.min(36, avail * 0.22);
    const row2 = row1;
    // Taller 1.5 km band (2c × rows 3–4)
    const row3 = Math.min(72, Math.max(52, avail * 0.48));
    const mapGap = 2.5;
    const halfW = (usableW - mapGap) / 2;

    const drawMap = (
      m: ReportPdfMap | undefined,
      x: number,
      top: number,
      w: number,
      h: number,
    ) => {
      if (!m) return;
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8);
      pdf.setTextColor(...ink);
      pdf.text(m.label, x + 1, top + 3);
      const imgTop = top + 4.5;
      const boxW = w;
      const boxH = h - 5.5;
      drawRoundedBox(x, imgTop, boxW, boxH);
      if (!m.dataUrl?.startsWith("data:")) return;

      const pad = 0.8;
      const innerW = boxW - pad * 2;
      const innerH = boxH - pad * 2;
      const natW = m.widthPx && m.widthPx > 0 ? m.widthPx : innerW;
      const natH = m.heightPx && m.heightPx > 0 ? m.heightPx : innerH;
      const scale = Math.min(innerW / natW, innerH / natH);
      const drawW = natW * scale;
      const drawH = natH * scale;
      const drawX = x + pad + (innerW - drawW) / 2;
      const drawY = imgTop + pad + (innerH - drawH) / 2;

      try {
        const fmtImg = m.dataUrl.includes("image/png") ? "PNG" : "JPEG";
        pdf.addImage(
          m.dataUrl,
          fmtImg,
          drawX,
          drawY,
          drawW,
          drawH,
          undefined,
          "FAST",
        );
      } catch {
        /* keep empty frame */
      }
    };

    const m100 = maps[0];
    const m500 = maps[1];
    const m1k = maps[2];
    const m15k = maps[3];

    drawMap(m100, margin, y, halfW, row1 + mapGap + row2);
    drawMap(m500, margin + halfW + mapGap, y, halfW, row1);
    drawMap(m1k, margin + halfW + mapGap, y + row1 + mapGap, halfW, row2);
    y += row1 + mapGap + row2 + mapGap;
    drawMap(m15k, margin, y, usableW, row3);
    y += row3 + 2;
  }

  stampFooter();

  // —— Picture pages (full / 2 halves / 4 quarters) ——
  const photoPages = chunkPictures(input.pictures.filter(Boolean));
  for (let pageIndex = 0; pageIndex < photoPages.length; pageIndex++) {
    const group = photoPages[pageIndex];
    pdf.addPage();
    y = margin;
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12);
    pdf.setTextColor(...ink);
    const title =
      photoPages.length > 1
        ? `Pictures · page ${pageIndex + 1} of ${photoPages.length}`
        : "Pictures";
    pdf.text(title, margin, y + 2);
    y += 8;

    const boxH = pageH - margin - 16 - y;
    const layout =
      group.length <= 1 ? "full" : group.length === 2 ? "half" : "quarters";

    if (layout === "full") {
      try {
        pdf.addImage(
          group[0],
          group[0].includes("image/png") ? "PNG" : "JPEG",
          margin,
          y,
          usableW,
          boxH,
          undefined,
          "FAST",
        );
      } catch {
        try {
          pdf.addImage(group[0], "PNG", margin, y, usableW, boxH, undefined, "FAST");
        } catch {
          /* skip */
        }
      }
    } else if (layout === "half") {
      const cellH = (boxH - gap) / 2;
      group.forEach((src, i) => {
        const top = y + i * (cellH + gap);
        try {
          pdf.addImage(
            src,
            src.includes("image/png") ? "PNG" : "JPEG",
            margin,
            top,
            usableW,
            cellH,
            undefined,
            "FAST",
          );
        } catch {
          try {
            pdf.addImage(src, "PNG", margin, top, usableW, cellH, undefined, "FAST");
          } catch {
            /* skip */
          }
        }
      });
    } else {
      const cellW = (usableW - gap) / 2;
      const cellH = (boxH - gap) / 2;
      group.forEach((src, i) => {
        const c = i % 2;
        const r = Math.floor(i / 2);
        const x = margin + c * (cellW + gap);
        const top = y + r * (cellH + gap);
        try {
          pdf.addImage(
            src,
            src.includes("image/png") ? "PNG" : "JPEG",
            x,
            top,
            cellW,
            cellH,
            undefined,
            "FAST",
          );
        } catch {
          try {
            pdf.addImage(src, "PNG", x, top, cellW, cellH, undefined, "FAST");
          } catch {
            /* skip */
          }
        }
      });
    }
    stampFooter();
  }

  return pdf.output("blob");
}
