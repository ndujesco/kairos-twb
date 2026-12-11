/**
 * Renders the Kairos mark to real PNG files.
 *
 *   npm run icons        (needs rsvg-convert: brew install librsvg)
 *
 * src/app/icon.tsx generates the favicon at /icon, which is a 32px route and
 * not a file. A notification icon has to be a plain URL the service worker can
 * point at, so we write proper files.
 *
 *   public/icon-192.png   the notification icon (Chrome draws it ~48-64px)
 *   public/icon-512.png   spare, for a manifest or a share card
 *   public/badge-96.png   monochrome mask Android uses in the status bar
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

/* the same paths as src/components/KairosMark.tsx, so the mark can never drift */
const GLASS =
  "M6 2v6l4 4-4 4v6h12v-6l-4-4 4-4V2H6zm10 14.5V20H8v-3.5l4-4 4 4zM8 7.5V4h8v3.5l-4 4-4-4z";
const HELD = "M8.6 6.2h6.8L12 9.6z";
const PAID = "M8.3 19.8v-2.7L12 13.6l3.7 3.5v2.7z";

/* icon on the night indigo, with the dark-mode money colours */
const icon = (size, radius) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${radius}" fill="#141830"/>
  <g transform="translate(${size * 0.14} ${size * 0.14}) scale(${(size * 0.72) / 24})">
    <path d="${HELD}" fill="#e6a23c"/><path d="${PAID}" fill="#3fbf8a"/><path d="${GLASS}" fill="#ffffff"/>
  </g></svg>`;

/* a badge is used as a mask: solid white on transparent */
const badge = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24"><path d="${GLASS}" fill="#ffffff"/></svg>`;

const out = fileURLToPath(new URL("../public/", import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kairos-icons-"));
const jobs = [
  ["icon-192.png", icon(192, 36)],
  ["icon-512.png", icon(512, 96)],
  ["badge-96.png", badge(96)],
];
for (const [file, svg] of jobs) {
  const src = path.join(tmp, file.replace(".png", ".svg"));
  fs.writeFileSync(src, svg);
  execFileSync("rsvg-convert", ["-o", path.join(out, file), src]);
  console.log("wrote public/" + file);
}
fs.rmSync(tmp, { recursive: true, force: true });
