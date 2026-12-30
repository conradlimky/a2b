/**
 * The app's own 3D models (made by art/*.py). A file is fetched once; `make` hands out copies that
 * share geometry. Colours are baked into the vertices, so a handful of materials cover everything;
 * "tint" surfaces take a colour and "screen"/"label" surfaces take a picture drawn by the app.
 */
import { CanvasTexture, Mesh, MeshStandardMaterial, SRGBColorSpace, type Material, type Object3D } from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { NIGHT } from "./night";

export type Parts = Map<string, Object3D>;
/** "cities/<id>" holds one city's landmarks (D129) */
export type ModelFile = "case" | "goods" | "city" | `cities/${string}`;
/** bump when case, goods or city changes: the service worker keeps old addresses for good */
const VERSION = 3;
/** a city's file rebuilt since it first shipped gets its own number here, so nobody downloads the rest again */
const REBUILT: Record<string, number> = {};
const modelUrl = (file: ModelFile) => `/models/${file}.glb?v=${REBUILT[file] ?? VERSION}`;

const plain = {
  matte: new MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }),
  gloss: new MeshStandardMaterial({ vertexColors: true, roughness: 0.24 }),
  metal: new MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 1 }),
  glow: new MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }),
};
// windows: lit by their own colour, stronger as it gets dark
plain.glow.onBeforeCompile = (s) => {
  s.uniforms.uNight = NIGHT;
  s.fragmentShader = s.fragmentShader
    .replace("#include <common>", "#include <common>\nuniform float uNight;")
    .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * (0.12 + uNight * 0.9);");
};

let loader: GLTFLoader | null = null;
const files = new Map<ModelFile, Promise<Map<string, Object3D>>>();

export function loadModels(file: ModelFile): Promise<Map<string, Object3D>> {
  let p = files.get(file);
  if (!p) {
    if (!loader) {
      const draco = new DRACOLoader().setDecoderPath("/draco/");
      loader = new GLTFLoader().setDRACOLoader(draco);
    }
    p = loader.loadAsync(modelUrl(file)).then((g) => {
      const parts = new Map<string, Object3D>();
      for (const o of [...g.scene.children]) parts.set(o.name, o);
      return parts;
    });
    // a failed download may be tried again (e.g. back online)
    p.catch(() => files.delete(file));
    files.set(file, p);
  }
  return p;
}

const kindOf = (m: Material) => m.name.replace(/^x_/, "").replace(/\.\d+$/, "");

export interface Look {
  tint?: string;
  tint2?: string;
  screen?: CanvasTexture;
  label?: CanvasTexture;
}

/** The shared material for a surface, or a fresh one for tinted and drawn surfaces. */
function materialFor(kind: string, look: Look, made: Map<string, MeshStandardMaterial>): Material {
  if (kind in plain) return plain[kind as keyof typeof plain];
  let m = made.get(kind);
  if (!m) {
    m = new MeshStandardMaterial({ roughness: kind === "tint" ? 0.42 : 0.8 });
    if (kind === "tint" || kind === "tint2") m.color.set(look[kind] ?? "#ffffff");
    else {
      m.map = look[kind as "screen" | "label"] ?? null;
      m.roughness = 0.5;
    }
    made.set(kind, m);
  }
  return m;
}

/** A copy of a named part. Its own materials are listed in `userData.own` (see `drop`). */
export function make(parts: Map<string, Object3D>, name: string, look: Look = {}): Object3D {
  const src = parts.get(name);
  if (!src) throw new Error(`No model called ${name}`);
  const o = src.clone(true);
  const made = new Map<string, MeshStandardMaterial>();
  o.traverse((c) => {
    if (!(c instanceof Mesh)) return;
    c.castShadow = c.receiveShadow = true;
    c.material = materialFor(kindOf(c.material as Material), look, made);
  });
  o.userData.own = [...made.values()];
  return o;
}

/** Free a copy's own materials and pictures (the shared ones stay). */
export function drop(o: Object3D) {
  o.traverse((c) => (c.userData.own as MeshStandardMaterial[] | undefined)?.forEach((m) => (m.map?.dispose(), m.dispose())));
  o.removeFromParent();
}

/** A picture drawn with canvas, for tags, screens and labels. */
export function draw(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): CanvasTexture {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  paint(el.getContext("2d")!);
  const t = new CanvasTexture(el);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  t.flipY = false;
  return t;
}
