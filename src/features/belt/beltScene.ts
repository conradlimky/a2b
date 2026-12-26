/** The baggage belt: a rubber belt with one suitcase per trip and a dashed space for the next one. */
import { BoxGeometry, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, RepeatWrapping, Vector3, type Object3D } from "three";
import { caseColour, INK } from "@/design/places";
import { draw, drop, loadModels, make } from "@/three/models";
import { damp, spring, type Stage } from "@/three/stage";
import { fontReady, tagPicture } from "./tag";

export interface BeltTrip {
  id: string;
  code: string;
  when: string;
}
export interface BeltScene {
  /** centre of each case in px from the left of the stage, in list order, then the empty space */
  place(centres: number[], pxPerUnit: number, baseY: number): void;
  setTrips(trips: BeltTrip[]): void;
  hover(id: string | null): void;
  /** the case hops off the belt towards you; resolves when it's time to go in */
  take(id: string): Promise<void>;
}

const TOP = 1;
const DEEP = 5.6;
const SLAT = 1.3;
const COUNT = 90;
function belt(): { root: Group; roll(x: number): void; free(): void } {
  const root = new Group();
  const rubber = new MeshStandardMaterial({ roughness: 0.7 });
  const slats = new InstancedMesh(new BoxGeometry(SLAT * 0.97, 0.14, DEEP), rubber, COUNT);
  slats.receiveShadow = true;
  slats.frustumCulled = false;
  const shades = [new Color("#262835"), new Color("#2f3241")];
  const steel = new MeshStandardMaterial({ color: "#d8dade", roughness: 0.28, metalness: 1 });
  const rail = new CylinderGeometry(0.24, 0.24, SLAT * COUNT, 18).rotateZ(Math.PI / 2);
  for (const z of [-DEEP / 2 - 0.2, DEEP / 2 + 0.2]) {
    const m = new Mesh(rail, steel);
    m.position.set(0, TOP, z);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
  }
  const stripes = draw(64, 64, (c) => {
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, 64, 64);
    c.fillStyle = INK;
    for (const x of [-32, 32]) {
      c.beginPath();
      c.moveTo(x, 64);
      c.lineTo(x + 32, 64);
      c.lineTo(x + 64, 0);
      c.lineTo(x + 32, 0);
      c.fill();
    }
  });
  stripes.wrapS = RepeatWrapping;
  stripes.repeat.set((SLAT * COUNT) / 0.8, 1);
  const skirt = new Mesh(new BoxGeometry(SLAT * COUNT, 0.8, 0.12), new MeshStandardMaterial({ map: stripes, roughness: 0.6 }));
  skirt.position.set(0, 0.4, DEEP / 2 + 0.12);
  skirt.castShadow = skirt.receiveShadow = true;
  const bed = new Mesh(new BoxGeometry(SLAT * COUNT, 0.1, DEEP), new MeshStandardMaterial({ color: "#14151d", roughness: 0.9 }));
  bed.position.y = TOP - 0.16;
  root.add(slats, skirt, bed);
  const m = new Matrix4();
  return {
    root,
    roll(x) {
      const first = Math.floor(-x / SLAT);
      for (let i = 0; i < COUNT; i++) {
        const n = first + i - COUNT / 2;
        slats.setMatrixAt(i, m.makeTranslation(x + n * SLAT, TOP - 0.07, 0));
        slats.setColorAt(i, shades[((n % 2) + 2) % 2]);
      }
      slats.instanceMatrix.needsUpdate = true;
      slats.instanceColor!.needsUpdate = true;
    },
    free() {
      root.traverse((o) => o instanceof Mesh && (o.geometry.dispose(), (o.material as MeshStandardMaterial).dispose()));
      stripes.dispose();
    },
  };
}

/** the dashed outline where the next case goes */
function gap(): Group {
  const g = new Group();
  const white = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.5 });
  const dash = new BoxGeometry(0.62, 0.17, 0.17);
  const put = (x: number, y: number, a: number, long = 1) => {
    const d = new Mesh(dash, white);
    d.position.set(x, y, 0);
    d.rotation.z = a;
    d.scale.x = long;
    d.castShadow = true;
    g.add(d);
  };
  const w = 1.9, h = 2.7, r = 0.6;
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) put(-w + r + (i + 0.5) * ((2 * (w - r)) / 4), s * h, 0);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) put(s * w, -h + r + (i + 0.5) * ((2 * (h - r)) / 6), Math.PI / 2);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) put(sx * (w - r * 0.3), sy * (h - r * 0.3), (sx * sy * -Math.PI) / 4, 0.8);
  put(0, 0, 0, 2.1);
  put(0, 0, Math.PI / 2, 2.1);
  g.position.set(0, TOP + 3, 0);
  return g;
}

interface Rider {
  id: string;
  slot: Group;
  body: Group;
  lift: number;
  drop: number;
}

export async function buildBelt(stage: Stage): Promise<{ scene: BeltScene; dispose: () => void }> {
  const [parts] = await Promise.all([loadModels("case"), fontReady()]);
  const riders = new Map<string, Rider>();
  let order: string[] = [];
  let hot: string | null = null;
  let taken: string | null = null;
  let last: { centres: number[]; k: number; baseY: number } | null = null;
  const track = belt();
  const empty = gap();
  stage.world.add(track.root, empty);
  stage.camera.fov = 24;
  track.roll(0);

  const rider = (t: BeltTrip, n: number): Rider => {
    const colour = caseColour(t.id);
    const slot = new Group();
    const body = new Group();
    const box = make(parts, "case", { tint: colour, tint2: "#2f3aa8" });
    box.rotation.x = Math.PI / 2;
    box.position.set(0, 4, -1.3);
    const tag = make(parts, "tag", { tint: INK, label: tagPicture(t.code, t.when, colour) });
    tag.rotation.set(Math.PI / 2, 0, 0);
    tag.rotation.order = "ZYX";
    tag.rotation.z = 0.12;
    tag.position.set(1.05, 5.35, 1.42);
    tag.scale.setScalar(1.25);
    body.add(box, tag);
    const seed = [...t.id].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 5);
    const names = ["stickSun", "stickPeak", "stickBar", "stickHeart"];
    [[-1.15, 5.6], [-0.95, 2.6], [1.0, 2.2]].forEach(([x, y], i) => {
      const s = make(parts, names[(seed + i * 3) % 4]);
      s.rotation.set(Math.PI / 2, 0, 0);
      s.rotation.order = "ZYX";
      s.rotation.z = (((seed >>> (i * 3)) % 9) - 4) * 0.08;
      s.position.set(x, y, 1.45);
      s.scale.setScalar(1.05);
      body.add(s);
    });
    body.rotation.y = ((seed % 7) - 3) * 0.06;
    slot.add(body);
    slot.position.y = TOP + 0.02;
    stage.world.add(slot);
    return { id: t.id, slot, body, lift: 0, drop: stage.reduced ? 1 : -0.16 * n };
  };

  const layout = () => {
    if (!last) return;
    const { centres, k, baseY } = last;
    const cam = stage.camera;
    const dist = stage.height / (2 * Math.tan((cam.fov * Math.PI) / 360) * k);
    const pitch = 0.2;
    cam.position.set(0, 3.6 + Math.sin(pitch) * dist, Math.cos(pitch) * dist);
    cam.lookAt(0, 3.6, 0);
    cam.far = dist * 3;
    // slide the picture so the foot of the cases lands on baseY
    const foot = new Vector3(0, TOP, 0);
    cam.clearViewOffset();
    cam.updateMatrixWorld();
    foot.project(cam);
    cam.setViewOffset(stage.width, stage.height, 0, ((1 - foot.y) / 2) * stage.height - baseY, stage.width, stage.height);
    order.forEach((id, i) => {
      const r = riders.get(id);
      if (r) r.slot.position.x = (centres[i] - stage.width / 2) / k;
    });
    const end = centres[order.length];
    empty.visible = end != null;
    if (end != null) empty.position.x = (end - stage.width / 2) / k;
    track.roll((centres[0] ?? 0) / k);
    stage.shadowArea(Math.max(9, stage.width / k / 2 + 2));
    stage.wake();
  };
  stage.onResize = layout;

  stage.tick((dt) => {
    let busy = false;
    for (const r of riders.values()) {
      if (r.drop < 1) {
        r.drop = Math.min(1, r.drop + dt * 1.5);
        busy = true;
      }
      const goal = hot === r.id && !taken ? 1 : 0;
      if (Math.abs(r.lift - goal) > 0.002) {
        r.lift = damp(r.lift, goal, 12, dt);
        busy = true;
      }
      if (taken === r.id) continue;
      const fallen = r.drop <= 0 ? 0 : spring(r.drop);
      r.body.position.y = (1 - fallen) * 11 + r.lift * 0.55;
      r.body.rotation.z = -r.lift * 0.07 + (1 - Math.min(1, Math.max(0, r.drop))) * 0.25;
      r.body.rotation.x = -r.lift * 0.05;
      r.slot.visible = r.drop > 0;
    }
    return busy;
  });

  const scene: BeltScene = {
    place(centres, k, baseY) {
      last = { centres, k, baseY };
      layout();
    },
    setTrips(trips) {
      const keep = new Set(trips.map((t) => t.id));
      for (const [id, r] of riders)
        if (!keep.has(id)) {
          drop(r.slot);
          riders.delete(id);
        }
      let n = 0;
      for (const t of trips) if (!riders.has(t.id)) riders.set(t.id, rider(t, n++));
      order = trips.map((t) => t.id);
      layout();
    },
    hover(id) {
      hot = id;
      stage.wake();
    },
    async take(id) {
      const r = riders.get(id);
      if (!r || stage.reduced) return;
      taken = id;
      const others = [...riders.values()].filter((x) => x !== r) as { slot: Object3D }[];
      const z = r.slot.position.x;
      await stage.play(460, (x) => {
        const e = x * x * (3 - 2 * x);
        r.body.position.set(-z * e * 0.8, Math.sin(x * Math.PI) * 1.6, e * 9);
        r.body.rotation.set(-e * 1.1, r.body.rotation.y * (1 - e * 0.1), 0);
        for (const o of others) o.slot.position.y = TOP - e * e * 14;
        track.root.position.y = -e * e * 14;
        empty.position.y = TOP + 3 - e * e * 14;
      });
    },
  };
  return {
    scene,
    dispose() {
      for (const r of riders.values()) drop(r.slot);
      track.free();
    },
  };
}
