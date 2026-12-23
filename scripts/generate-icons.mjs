import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import sharp from "sharp";

const outputDir = fileURLToPath(new URL("../public/icons/", import.meta.url));

/**
 * One mark, one safe zone: all artwork lives inside the central 80% circle,
 * so the same drawing works as a regular icon, a maskable icon, and an
 * opaque iOS touch icon.
 */
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Sleep Tracker">
  <defs>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#7ccf00" stop-opacity="0.22"/>
      <stop offset="1" stop-color="#7ccf00" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" fill="#090b0c"/>
  <circle cx="256" cy="264" r="188" fill="url(#glow)"/>
  <circle cx="246" cy="276" r="108" fill="#7ccf00"/>
  <circle cx="292" cy="238" r="90" fill="#090b0c"/>
  <path d="M350 150 L356 171 L377 177 L356 183 L350 204 L344 183 L323 177 L344 171 Z" fill="#fda5d5"/>
  <circle cx="166" cy="174" r="6" fill="#fda5d5" fill-opacity="0.85"/>
  <circle cx="394" cy="262" r="4" fill="#7ccf00" fill-opacity="0.6"/>
</svg>
`;

const pngTargets = [
  ["icon-192.png", 192],
  ["icon-512.png", 512],
  ["icon-maskable-512.png", 512],
  ["apple-touch-icon.png", 180],
];

await mkdir(outputDir, { recursive: true });
await writeFile(path.join(outputDir, "icon.svg"), svg, "utf8");

const source = Buffer.from(svg, "utf8");

for (const [fileName, size] of pngTargets) {
  await sharp(source, { density: 384 })
    .flatten({ background: "#090b0c" })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(path.join(outputDir, fileName));
}

console.log(`Generated ${pngTargets.length + 1} icon files in public/icons.`);
