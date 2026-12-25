import fs from "node:fs";
import sharp from "sharp";

const src = fs.existsSync("public/apps/landplot-mapper/promo-landscape.jpg")
  ? "public/apps/landplot-mapper/promo-landscape.jpg"
  : "public/apps/landplot-mapper/promo-landscape.webp";

const base = await sharp(src).resize(1200, 630, { fit: "cover" }).jpeg({ quality: 82 }).toBuffer();
const overlay = Buffer.from(`<svg width="1200" height="630">
  <rect width="1200" height="630" fill="rgba(11,18,32,0.55)"/>
  <text x="80" y="300" fill="#f4f7fb" font-size="72" font-family="Arial" font-weight="700">Dremu's App</text>
  <text x="80" y="370" fill="#d5deea" font-size="32" font-family="Arial">Windows, Android and web tools</text>
</svg>`);

await sharp(base).composite([{ input: overlay }]).jpeg({ quality: 84 }).toFile("public/og.jpg");
console.log("wrote public/og.jpg", fs.statSync("public/og.jpg").size);
