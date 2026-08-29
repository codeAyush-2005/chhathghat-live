/**
 * convert-frames.mjs
 *
 * Converts JPG frames from the source directory to WebP format.
 * - Source: ezgif-frame-001.jpg … ezgif-frame-300.jpg
 * - Output: public/frames/frame_0001.webp … frame_0300.webp
 * - Only downsizes if width > 1920px; never upscales
 * - WebP quality 85
 * - Reports total size, average size, dimension consistency
 */

import sharp from "sharp";
import { readdir, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");

const SRC_DIR = String.raw`c:\Users\lenovo\Downloads\ezgif-60ac303d9e0c55e0-jpg`;
const OUT_DIR = path.join(PROJECT_ROOT, "public", "frames");
const TOTAL_FRAMES = 300;
const MAX_WIDTH = 1920;
const WEBP_QUALITY = 85;
const CONCURRENCY = 8; // process 8 frames at a time to avoid memory pressure

async function main() {
  // ── 1. Ensure output directory exists ──────────────────────────────
  await mkdir(OUT_DIR, { recursive: true });

  // ── 2. Build file map (source → destination) ──────────────────────
  const files = (await readdir(SRC_DIR))
    .filter((f) => /^ezgif-frame-\d+\.jpg$/i.test(f))
    .sort();

  if (files.length !== TOTAL_FRAMES) {
    console.warn(
      `⚠  Expected ${TOTAL_FRAMES} source frames, found ${files.length}`
    );
  }

  console.log(`\n🔍  Source directory: ${SRC_DIR}`);
  console.log(`📂  Output directory: ${OUT_DIR}`);
  console.log(`📄  Source files found: ${files.length}\n`);

  // ── 3. Probe the first frame to report source resolution ──────────
  const firstSrcPath = path.join(SRC_DIR, files[0]);
  const probe = await sharp(firstSrcPath).metadata();
  console.log(
    `📐  Source resolution (first frame): ${probe.width} × ${probe.height}`
  );
  if (probe.width <= MAX_WIDTH) {
    console.log(
      `✅  Width ≤ ${MAX_WIDTH}px — frames will NOT be resized (kept as-is)\n`
    );
  } else {
    console.log(
      `⬇️  Width > ${MAX_WIDTH}px — frames will be resized to ${MAX_WIDTH}px wide\n`
    );
  }

  // ── 4. Convert frames in batches ──────────────────────────────────
  const dimensions = []; // { index, width, height }
  let convertedCount = 0;
  const startTime = Date.now();

  for (let i = 0; i < files.length; i += CONCURRENCY) {
    const batch = files.slice(i, i + CONCURRENCY);
    await Promise.all(
      batch.map(async (file) => {
        const srcPath = path.join(SRC_DIR, file);
        // Extract the numeric part: "ezgif-frame-042.jpg" → 42
        const num = parseInt(file.match(/(\d+)/)[1], 10);
        // Zero-pad to 4 digits: 42 → "0042"
        const outName = `frame_${String(num).padStart(4, "0")}.webp`;
        const outPath = path.join(OUT_DIR, outName);

        let pipeline = sharp(srcPath);
        const meta = await sharp(srcPath).metadata();

        // Only resize if wider than MAX_WIDTH
        if (meta.width > MAX_WIDTH) {
          pipeline = pipeline.resize({ width: MAX_WIDTH, withoutEnlargement: true });
        }

        await pipeline
          .webp({ quality: WEBP_QUALITY })
          .toFile(outPath);

        // Read back output dimensions for consistency check
        const outMeta = await sharp(outPath).metadata();
        dimensions.push({
          index: num,
          width: outMeta.width,
          height: outMeta.height,
        });

        convertedCount++;
        if (convertedCount % 50 === 0 || convertedCount === files.length) {
          const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
          console.log(
            `   ✔ ${convertedCount}/${files.length} converted (${elapsed}s)`
          );
        }
      })
    );
  }

  // ── 5. Verify output count ────────────────────────────────────────
  const outputFiles = (await readdir(OUT_DIR)).filter((f) =>
    f.endsWith(".webp")
  );
  console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`📊  CONVERSION REPORT`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`   Output file count: ${outputFiles.length}`);
  if (outputFiles.length === TOTAL_FRAMES) {
    console.log(`   ✅  Count matches expected ${TOTAL_FRAMES}`);
  } else {
    console.log(
      `   ❌  MISMATCH — expected ${TOTAL_FRAMES}, got ${outputFiles.length}`
    );
  }

  // ── 6. Total and average size ─────────────────────────────────────
  let totalBytes = 0;
  for (const f of outputFiles) {
    const s = await stat(path.join(OUT_DIR, f));
    totalBytes += s.size;
  }
  const totalMB = (totalBytes / (1024 * 1024)).toFixed(2);
  const avgKB = (totalBytes / outputFiles.length / 1024).toFixed(2);
  console.log(`\n   Total size of /public/frames/:  ${totalMB} MB`);
  console.log(`   Average size per frame:         ${avgKB} KB`);

  // ── 7. Dimension report ───────────────────────────────────────────
  dimensions.sort((a, b) => a.index - b.index);
  const first = dimensions[0];
  const middle = dimensions[Math.floor(dimensions.length / 2)];
  const last = dimensions[dimensions.length - 1];

  console.log(`\n   Dimensions (first  — frame_${String(first.index).padStart(4, "0")}.webp):  ${first.width} × ${first.height}`);
  console.log(`   Dimensions (middle — frame_${String(middle.index).padStart(4, "0")}.webp):  ${middle.width} × ${middle.height}`);
  console.log(`   Dimensions (last   — frame_${String(last.index).padStart(4, "0")}.webp):  ${last.width} × ${last.height}`);

  // ── 8. Flag inconsistencies ───────────────────────────────────────
  const refW = first.width;
  const refH = first.height;
  const outliers = dimensions.filter(
    (d) => d.width !== refW || d.height !== refH
  );

  if (outliers.length === 0) {
    console.log(`\n   ✅  All ${dimensions.length} frames have consistent dimensions (${refW} × ${refH})`);
  } else {
    console.log(
      `\n   ⚠️  DIMENSION INCONSISTENCY DETECTED — ${outliers.length} frame(s) differ from ${refW}×${refH}:`
    );
    for (const o of outliers) {
      console.log(
        `       frame_${String(o.index).padStart(4, "0")}.webp → ${o.width} × ${o.height}`
      );
    }
  }

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`\n   Total conversion time: ${elapsed}s`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
}

main().catch((err) => {
  console.error("❌  Fatal error:", err);
  process.exit(1);
});
