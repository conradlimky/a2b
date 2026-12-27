/**
 * The one 3D stage every scene uses (D99): renderer, camera, light that follows the sun slider,
 * a floor that only shows shadows (the flat ground colour is the page behind the canvas), picking,
 * and HTML labels pinned to objects. It draws only while something moves.
 */
import {
  AmbientLight, Color, DirectionalLight, Group, Mesh, NeutralToneMapping, Object3D, PCFShadowMap, PerspectiveCamera, PlaneGeometry,
  PMREMGenerator, Raycaster, Scene, ShadowMaterial, Vector2, Vector3, WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { redraws } from "@/dev/redraws";
import { NIGHT } from "./night";

/** Runs every frame while the stage is awake; return true to stay awake. */
export type Ticker = (dt: number, t: number) => boolean | void;

export const damp = (from: number, to: number, speed: number, dt: number) => to + (from - to) * Math.exp(-speed * dt);
export const ease = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;
/** overshoots a little, for things that pop up */
export const spring = (x: number) => {
  const v = Math.min(1, Math.max(0, x));
  return 1 + 2.4 * (v - 1) ** 3 + 1.4 * (v - 1) ** 2;
};

let graphics: boolean | null = null;
/** Can this machine draw 3D without stalling? */
export function hasGraphics(): boolean {
  if (graphics == null) {
    const gl = document.createElement("canvas").getContext("webgl2");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    graphics = !!gl && !/swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return graphics;
}

interface Pin { el: HTMLElement; at: Object3D; offset: Vector3 }

export class Stage {
  readonly scene = new Scene();
  readonly world = new Group();
  readonly camera = new PerspectiveCamera(30, 1, 0.5, 400);
  readonly renderer: WebGLRenderer;
  readonly sun = new DirectionalLight("#fff1dc", 2.6);
  readonly fill = new AmbientLight("#ffffff", 0.5);
  readonly reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  width = 1;
  height = 1;
  private readonly floor: Mesh<PlaneGeometry, ShadowMaterial>;
  private readonly tickers = new Set<Ticker>();
  private readonly pins = new Map<HTMLElement, Pin>();
  private readonly ray = new Raycaster();
  private readonly ro: ResizeObserver;
  private frame = 0;
  private again = false;
  private last = 0;
  private slow = 0;
  private ratio = Math.min(devicePixelRatio, 2);
  private dead = false;
  /** called after each resize, before the next frame */
  onResize: (() => void) | null = null;

  /** Throws when there's no WebGL, or only a processor pretending to be a graphics chip (it would freeze the page). */
  constructor(private readonly box: HTMLElement) {
    if (!hasGraphics()) throw new Error("No graphics chip");
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    const r = this.renderer;
    r.toneMapping = NeutralToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    r.setPixelRatio(this.ratio);
    r.domElement.setAttribute("aria-hidden", "true");
    r.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    box.prepend(r.domElement);
    const pm = new PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    this.floor = new Mesh(new PlaneGeometry(600, 600), new ShadowMaterial({ color: "#14163a", opacity: 0.24 }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.radius = 5;
    this.sun.shadow.normalBias = 0.05;
    this.shadowArea(14);
    this.scene.add(this.world, this.floor, this.sun, this.sun.target, this.fill);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(box);
    this.resize();
    if (process.env.NODE_ENV === "development") redraws.add(this.draw);
  }

  private readonly draw = () => this.renderer.render(this.scene, this.camera);

  /** Height of the floor that catches shadows. */
  setFloor(y: number) {
    this.floor.position.y = y;
  }

  /** Half-size of the area that gets shadows, around `at`. */
  shadowArea(half: number, at = new Vector3()) {
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -half;
    c.right = c.top = half;
    c.near = 1;
    c.far = half * 6;
    c.updateProjectionMatrix();
    this.sun.target.position.copy(at);
    this.sun.position.set(at.x - half * 0.9, at.y + half * 2.2, at.z + half * 1.1);
  }

  /** Light for a sun altitude in degrees: noon white, low sun orange, night blue with lamps on. */
  setSun(altitude: number) {
    const day = Math.min(1, Math.max(0, (altitude + 4) / 16));
    this.sun.color.copy(new Color("#8fa4ff")).lerp(new Color("#ffb46b"), Math.min(1, day * 3)).lerp(new Color("#fff4e2"), Math.max(0, day * 1.5 - 0.5));
    this.sun.intensity = 0.9 + day * 1.8;
    this.fill.color.set(day > 0.4 ? "#ffffff" : "#aab4ff");
    this.fill.intensity = 0.3 + day * 0.45;
    this.scene.environmentIntensity = 0.28 + day * 0.5;
    this.floor.material.opacity = 0.42 - day * 0.18;
    NIGHT.value = 1 - day;
    this.wake();
  }

  private resize() {
    const w = Math.max(1, this.box.clientWidth), h = Math.max(1, this.box.clientHeight);
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.onResize?.();
    this.wake();
  }

  tick(f: Ticker) {
    this.tickers.add(f);
    this.wake();
    return () => void this.tickers.delete(f);
  }

  /** Runs `f` from 0 to 1 over `ms`, then resolves (at once with reduced motion). */
  play(ms: number, f: (x: number) => void, delay = 0): Promise<void> {
    if (this.reduced || this.dead) {
      f(1);
      this.wake();
      return Promise.resolve();
    }
    return new Promise((done) => {
      let at = -delay / 1000;
      const stop = this.tick((dt) => {
        at += dt;
        if (at < 0) return true;
        const x = Math.min(1, at / (ms / 1000));
        f(x);
        if (x < 1) return true;
        stop();
        done();
      });
    });
  }

  wake() {
    this.again = true;
    if (this.frame || this.dead) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.loop);
  }

  private loop = (now: number) => {
    // `frame` stays set while drawing, so a wake() from inside a ticker can't start a second loop
    this.again = false;
    const raw = (now - this.last) / 1000;
    const dt = Math.min(0.05, Math.max(0.001, raw));
    this.last = now;
    let busy = false;
    for (const f of [...this.tickers]) if (f(dt, now / 1000)) busy = true;
    this.renderer.render(this.scene, this.camera);
    this.place();
    if (this.dead) return;
    if (!busy) {
      this.frame = this.again ? requestAnimationFrame(this.loop) : 0;
      return;
    }
    // too slow for the machine: draw fewer pixels
    this.slow = raw > 0.034 ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow > 14 && this.ratio > 0.7) {
      this.ratio *= 0.75;
      this.slow = 0;
      this.renderer.setPixelRatio(this.ratio);
    }
    this.frame = requestAnimationFrame(this.loop);
  };

  /** Keep an HTML element over an object (its centre bottom on the point). Returns the undo. */
  pin(el: HTMLElement, at: Object3D, offset = new Vector3()) {
    this.pins.set(el, { el, at, offset });
    this.wake();
    return () => void this.pins.delete(el);
  }

  private place() {
    const v = new Vector3();
    for (const { el, at, offset } of this.pins.values()) {
      at.updateWorldMatrix(true, false);
      v.copy(offset).applyMatrix4(at.matrixWorld).project(this.camera);
      const behind = v.z > 1;
      let x = ((v.x + 1) / 2) * this.width;
      // a label near the edge stays whole; one whose thing is out of sight goes with it
      const half = ((el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0) / 2 + 6;
      if (x > 0 && x < this.width && half * 2 < this.width) x = Math.min(this.width - half, Math.max(half, x));
      el.style.translate = `${x}px ${((1 - v.y) / 2) * this.height}px`;
      el.style.visibility = behind ? "hidden" : "";
    }
  }

  /** What's under a pointer, nearest first (instance numbers included). */
  hit(e: { clientX: number; clientY: number }, among: Object3D[]) {
    const b = this.box.getBoundingClientRect();
    this.ray.setFromCamera(new Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), this.camera);
    return this.ray.intersectObjects(among, true);
  }

  /** The nearest object under a pointer, walking up to the first one with `userData.id`. */
  pick(e: { clientX: number; clientY: number }, among: Object3D[]): Object3D | null {
    let o: Object3D | null = this.hit(e, among)[0]?.object ?? null;
    while (o && o.userData.id == null) o = o.parent;
    return o;
  }

  /** World units per screen pixel at a distance from the camera. */
  unitsPerPixel(distance: number) {
    return (2 * distance * Math.tan((this.camera.fov * Math.PI) / 360)) / this.height;
  }

  dispose() {
    this.dead = true;
    redraws.delete(this.draw);
    cancelAnimationFrame(this.frame);
    this.ro.disconnect();
    this.tickers.clear();
    this.pins.clear();
    this.scene.environment?.dispose();
    this.floor.geometry.dispose();
    this.floor.material.dispose();
    this.sun.shadow.map?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
