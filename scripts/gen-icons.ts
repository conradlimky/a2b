/**
 * Writes the app icons in public/icons/ from the A2B mark (src/design/Logo.tsx). Run after
 * changing the mark: `npx tsx scripts/gen-icons.ts`. Uses sharp, which ships with Next.js.
 */
import { writeFileSync } from "node:fs";
import sharp from "sharp";

const glyph = `
  <line x1="6" x2="58" y1="44" y2="44" stroke="#fff" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/>
  <path d="M12 44 A20 20 0 0 1 52 44" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/>
  <circle cx="32" cy="24" r="6.5" fill="#ffd27a" stroke="#fff" stroke-width="2.5"/>
  <circle cx="12" cy="44" r="5" fill="#fff"/>
  <circle cx="52" cy="44" r="5" fill="#fff"/>`;
const sky = `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#2a2266"/><stop offset=".55" stop-color="#8e3b94"/>
  <stop offset=".82" stop-color="#f0607a"/><stop offset="1" stop-color="#ff9a4d"/></linearGradient></defs>`;

/** rounded: the mark as shown in the app; full: square, glyph inside the maskable safe zone */
const svg = (shape: "rounded" | "full") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${sky}` +
  (shape === "rounded"
    ? `<rect width="64" height="64" rx="15" fill="url(#s)"/>${glyph}`
    : `<rect width="64" height="64" fill="url(#s)"/><g transform="translate(9.6 11) scale(.7)">${glyph}</g>`) +
  `</svg>`;

writeFileSync("public/icons/icon.svg", svg("rounded"));
const out: [string, "rounded" | "full", number][] = [
  ["icon-192.png", "rounded", 192],
  ["icon-512.png", "rounded", 512],
  ["maskable-512.png", "full", 512],
  ["apple-touch-icon.png", "full", 180],
];
Promise.all(
  out.map(([name, shape, size]) =>
    sharp(Buffer.from(svg(shape)), { density: 72 * (size / 64) }).resize(size, size).png().toFile(`public/icons/${name}`),
  ),
).then(() => console.log("icons written"));
