// MapLibre 6 loads its web worker relative to its own module URL, which a bundler rewrites.
// Serve the (self-contained) worker from public/ instead; TripMap points setWorkerUrl at it.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const dist = dirname(require.resolve("maplibre-gl/package.json")) + "/dist";
const out = join(import.meta.dirname, "..", "public", "maplibre");
mkdirSync(out, { recursive: true });
copyFileSync(join(dist, "maplibre-gl-worker.mjs"), join(out, "maplibre-gl-worker.mjs"));

// Pretendard (OFL) for the PDF export: @react-pdf needs real font files to draw Korean text.
const fonts = join(dirname(require.resolve("pretendard/package.json")), "dist", "public", "static");
const fontsOut = join(import.meta.dirname, "..", "public", "fonts");
mkdirSync(fontsOut, { recursive: true });
for (const w of ["Regular", "Bold"]) copyFileSync(join(fonts, `Pretendard-${w}.otf`), join(fontsOut, `Pretendard-${w}.otf`));

// three.js's Draco decoder (Apache 2.0) unpacks the 3D models in public/models.
const draco = join(dirname(require.resolve("three/package.json")), "examples", "jsm", "libs", "draco", "gltf");
const dracoOut = join(import.meta.dirname, "..", "public", "draco");
mkdirSync(dracoOut, { recursive: true });
for (const f of ["draco_decoder.wasm", "draco_wasm_wrapper.js"]) copyFileSync(join(draco, f), join(dracoOut, f));
