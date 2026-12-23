import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import sharp from "sharp";

const outputDir = fileURLToPath(new URL("../public/icons/", import.meta.url));

const LIME = "#7ccf00"; // --primary
const INK = "#0b1205"; // --primary-foreground (high-contrast dark green/black)

/**
 * Lucide "Moon" path — the same glyph and 2.25 stroke used in the in-app
 * header logo. The icon box is 50% of the tile (20px glyph in a 40px tile),
 * so the launcher icon and the header mark share the same proportions.
 */
const MOON_PATH =
  "M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401";

const moon = `<g transform="translate(256 256) scale(10.6666667) translate(-12 -12)">
    <path d="${MOON_PATH}" fill="none" stroke="${INK}" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"/>
  </g>`;

/** Opaque, full-bleed lime tile for home-screen icons (the OS rounds corners). */
const fullBleedSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Sleep Tracker">
  <rect width="512" height="512" fill="${LIME}"/>
  ${moon}
</svg>
`;

/** Rounded version for browser tabs/favicons, where no OS mask is applied. */
const roundedSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Sleep Tracker">
  <rect width="512" height="512" rx="112" fill="${LIME}"/>
  ${moon}
</svg>
`;

const pngTargets = [
  ["app-icon-192.png", 192],
  ["app-icon-512.png", 512],
  ["app-icon-maskable-512.png", 512],
  ["app-icon-apple-touch.png", 180],
];

await mkdir(outputDir, { recursive: true });
await writeFile(path.join(outputDir, "app-icon.svg"), roundedSvg, "utf8");

const source = Buffer.from(fullBleedSvg, "utf8");

for (const [fileName, size] of pngTargets) {
  await sharp(source, { density: 384 })
    .flatten({ background: LIME })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(path.join(outputDir, fileName));
}

console.log(`Generated ${pngTargets.length + 1} icon files in public/icons.`);
