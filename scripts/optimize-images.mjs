/**
 * Compress public JPG/PNG for static GitHub Pages + emit .webp siblings.
 * Reads into memory first so Windows file locks don't break in-place writes.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve("public");

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (/\.(jpe?g|png)$/i.test(name)) out.push(full);
  }
  return out;
}

function maxWidthFor(file) {
  const base = path.basename(file).toLowerCase();
  const dir = path.dirname(file).toLowerCase();
  if (/icon|logo/.test(base) || /partners/.test(dir)) return 256;
  if (/screenshot/.test(base)) return 840;
  return 1280;
}

function writeAtomic(dest, buf) {
  const tmp = `${dest}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, buf);
  fs.renameSync(tmp, dest);
}

async function optimize(file) {
  const ext = path.extname(file).toLowerCase();
  const maxW = maxWidthFor(file);
  const before = fs.statSync(file).size;
  const inputBuf = fs.readFileSync(file);

  const resized = sharp(inputBuf, { failOn: "none" })
    .rotate()
    .resize({ width: maxW, withoutEnlargement: true });

  const webpPath = file.replace(/\.(jpe?g|png)$/i, ".webp");
  const webpBuf = await resized
    .clone()
    .webp({ quality: ext === ".png" ? 78 : 72, alphaQuality: 80 })
    .toBuffer();
  writeAtomic(webpPath, webpBuf);

  let outBuf;
  if (ext === ".png") {
    outBuf = await sharp(inputBuf, { failOn: "none" })
      .rotate()
      .resize({ width: maxW, withoutEnlargement: true })
      .png({ compressionLevel: 9, palette: true, quality: 80 })
      .toBuffer();
  } else {
    outBuf = await sharp(inputBuf, { failOn: "none" })
      .rotate()
      .resize({ width: maxW, withoutEnlargement: true })
      .jpeg({ quality: 72, mozjpeg: true })
      .toBuffer();
  }

  if (outBuf.length < before) writeAtomic(file, outBuf);

  const after = fs.statSync(file).size;
  return {
    file: path.relative(ROOT, file),
    before,
    after,
    webp: webpBuf.length,
    saved: Math.max(0, before - after),
  };
}

const results = [];
for (const file of walk(ROOT)) {
  try {
    results.push(await optimize(file));
    process.stdout.write(".");
  } catch (err) {
    console.error("\nfail", path.relative(ROOT, file), err.message);
  }
}

const saved = results.reduce((n, r) => n + r.saved, 0);
const webp = results.reduce((n, r) => n + r.webp, 0);
console.log(
  `\nDone ${results.length} files; originals saved ${(saved / 1024).toFixed(0)} KB; webp total ${(webp / 1024).toFixed(0)} KB`,
);
