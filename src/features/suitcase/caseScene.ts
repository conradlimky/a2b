/** The open suitcase: each thing in it (or lying next to it) is a section of the trip. */
import { DoubleSide, Group, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, Vector3 } from "three";
import { caseColour, INK } from "@/design/places";
import { fontReady, tagPicture } from "@/features/belt/tag";
import type { PlannerTab } from "@/features/planner/ui-store";
import { mix } from "@/lib/colour";
import { drop, loadModels, make } from "@/three/models";
import { damp, ease, spring, type Stage } from "@/three/stage";
import { letterPicture, mapPicture, phonePicture, type MapRoute, type PhoneScreen } from "./pictures";

export interface CaseData {
  id: string;
  code: string;
  when: string;
  routes: MapRoute[];
  phone: PhoneScreen;
}
export interface CaseScene {
  things: Map<PlannerTab, Object3D>;
  /** where a label hangs on its thing */
  spot(tab: PlannerTab): Vector3;
  hover(tab: PlannerTab | null): void;
  /** the lid opens (or is open already) and everything settles */
  open(fromBelt: boolean): Promise<void>;
  /** the camera dives to a thing */
  enter(tab: PlannerTab): Promise<void>;
  /** px kept clear at the top for the title */
  setTop(px: number): void;
}

const W = 5, H = 1.3;
export const CUBES = [
  { letter: "A", colour: "#ffd23f" },
  { letter: "B", colour: "#27b38a" },
  { letter: "C", colour: "#ff7a3c" },
  { letter: "D", colour: "#4fb4f5" },
];

/** x, z, turn (degrees), size; y is set by what it lies on */
type Place = [number, number, number, number];
interface Spec {
  on: "lid" | "base" | "floor";
  wide: Place;
  tall: Place;
  label: [number, number, number];
  /** where the label goes on a tall screen, if it would run into its neighbour */
  tallLabel?: [number, number, number];
}
const SPEC: Record<PlannerTab, Spec> = {
  itinerary: { on: "lid", wide: [-0.05, -1.72, -4, 1], tall: [-1.2, -0.98, -3, 0.9], label: [0, 0.3, 0.2] },
  today: { on: "lid", wide: [-1.7, 0.72, -8, 1.15], tall: [1.25, -1.0, -5, 1.1], label: [0, 0.2, 0.2], tallLabel: [0, 0.2, -1.5] },
  log: { on: "lid", wide: [-0.35, 0.72, 8, 1], tall: [2.45, -1.0, 7, 0.95], label: [0, 0.3, 0.3] },
  checklists: { on: "lid", wide: [1.32, 0.66, -5, 0.88], tall: [-0.25, 1.25, 4, 0.9], label: [0, 0.2, 0.3] },
  budget: { on: "lid", wide: [-1.15, 2.42, -7, 1], tall: [-2.2, 1.3, -8, 0.95], label: [0, 0.4, 0.2], tallLabel: [-0.55, 0.4, 0.2] },
  journal: { on: "lid", wide: [1.3, 2.5, 16, 0.86], tall: [1.95, 1.4, 14, 1], label: [0, 0.6, 0.5], tallLabel: [0.25, 0.6, 0.5] },
  packing: { on: "base", wide: [0, 0, 0, 1], tall: [0, 0, 0, 1], label: [0, 1.1, 0] },
  overview: { on: "floor", wide: [-6.7, -1.2, 14, 1.7], tall: [-2.7, 6.7, 10, 1.5], label: [0, 0.2, 0.5] },
  shopping: { on: "floor", wide: [6.5, -1.7, -14, 1.5], tall: [0.1, 6.9, -10, 1.35], label: [0, 0.6, 0.45] },
  conditions: { on: "floor", wide: [6.7, 1.9, -12, 1], tall: [2.7, 7.0, 14, 0.62], label: [0, 0.5, 0.3] },
};

/** a paper map in six folds */
function foldedMap(routes: MapRoute[]): Object3D {
  const g = new PlaneGeometry(4, 2.5, 6, 1).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, Math.round((p.getX(i) + 2) / (4 / 6)) % 2 ? 0.2 : 0.03);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  g.dispose();
  const map = mapPicture(routes);
  map.flipY = true;
  const m = new MeshStandardMaterial({ map, roughness: 0.85, side: DoubleSide });
  const o = new Mesh(flat, m);
  o.castShadow = o.receiveShadow = true;
  o.userData.own = [m];
  return new Group().add(o);
}

export function buildCase(data: CaseData) {
  return async (stage: Stage): Promise<{ scene: CaseScene; dispose: () => void }> => {
    const [parts] = await Promise.all([loadModels("case"), fontReady()]);
    const colour = caseColour(data.id);
    const root = new Group();
    const box = make(parts, "case", { tint: colour, tint2: "#2f3aa8" });
    box.position.x = W / 2 + 0.04;
    root.add(box);
    const lid = box.getObjectByName("lid")!;
    // what lies in the lid hangs in it upside down until it's open
    const inLid = new Group();
    inLid.position.set(W / 2, H, 0);
    inLid.rotation.z = Math.PI;
    lid.add(inLid);
    const pad = make(parts, "pad", { tint: mix(colour, "#ffffff", 0.62) });
    pad.position.y = 0.62;
    inLid.add(pad);
    // these two turn against the case on a tall screen, so the things in it stay upright
    const lidTop = new Group();
    lidTop.position.y = 0.93;
    inLid.add(lidTop);
    const inBase = new Group();
    inBase.position.y = 0.16;
    box.add(inBase);
    stage.world.add(root);

    const things = new Map<PlannerTab, Object3D>();
    const put = (tab: PlannerTab, model: Object3D, y = 0) => {
      const o = new Group();
      const inner = new Group().add(model);
      model.position.y += y;
      o.add(inner);
      o.userData = { id: tab, inner, lift: 0 };
      things.set(tab, o);
      ({ lid: lidTop, base: inBase, floor: stage.world })[SPEC[tab].on].add(o);
    };
    put("itinerary", foldedMap(data.routes));
    put("today", make(parts, "phone", { screen: phonePicture(data.phone) }));
    put("log", make(parts, "passport"));
    put("budget", make(parts, "wallet"));
    put("checklists", make(parts, "board"));
    put("journal", make(parts, "camera"));
    put("overview", make(parts, "tag", { tint: INK, label: tagPicture(data.code, data.when, colour) }), 0.05);
    put("shopping", make(parts, "bag"));
    put("conditions", make(parts, "umbrella"));
    const cubes = new Group();
    const letters = CUBES.map((c, i) => {
      const cube = make(parts, "cube", { tint: c.colour, label: letterPicture(c.letter, false) });
      cube.position.set(i % 2 ? 1.14 : -1.14, 0, i < 2 ? -1.56 : 1.56);
      cubes.add(cube);
      return cube;
    });
    put("packing", cubes);

    let tall = false;
    let hot: PlannerTab | null = null;
    let top = 150;
    let diving = false;
    const cam = stage.camera;
    cam.fov = 26;
    const home = new Vector3();
    const look = new Vector3();

    const layout = () => {
      const was = tall;
      tall = stage.width / stage.height < 0.9;
      root.rotation.y = tall ? -Math.PI / 2 : 0;
      lidTop.rotation.y = tall ? Math.PI / 2 : 0;
      for (const [tab, o] of things) {
        const [x, z, turn, size] = SPEC[tab][tall ? "tall" : "wide"];
        o.position.set(x, 0, z);
        o.rotation.y = (turn * Math.PI) / 180;
        o.scale.setScalar(size);
      }
      if (was !== tall)
        letters.forEach((o, i) => {
          for (const m of o.userData.own as MeshStandardMaterial[]) {
            if (!m.map) continue;
            m.map.dispose();
            m.map = letterPicture(CUBES[i].letter, tall);
            m.needsUpdate = true;
          }
        });
      const pitch = tall ? 1.12 : 0.92;
      const [wide, high] = tall ? [7.7, 14.6] : [16.6, 9.4];
      const tan = Math.tan((cam.fov * Math.PI) / 360);
      const free = Math.max(200, stage.height - top - (tall ? 16 : 28));
      // far enough back for the width, and for the depth in what's left under the title
      const far = Math.max(wide / (2 * tan * (stage.width / stage.height)), (high * Math.sin(pitch) * stage.height) / (2 * tan * free)) + (tall ? 1.4 : 2);
      look.set(0, 0.4, tall ? 1.5 : 0.1);
      home.set(0, look.y + Math.sin(pitch) * far, look.z + Math.cos(pitch) * far);
      cam.far = far * 3;
      cam.setViewOffset(stage.width, stage.height, 0, -(top - (tall ? 0 : 10)) / 2, stage.width, stage.height);
      if (!diving) {
        cam.position.copy(home);
        cam.lookAt(look);
      }
      stage.shadowArea(tall ? 10 : 10.5, look);
      stage.wake();
    };
    stage.onResize = layout;
    layout();

    stage.tick((dt) => {
      let busy = false;
      for (const [tab, o] of things) {
        const goal = hot === tab ? 1 : 0;
        if (Math.abs(o.userData.lift - goal) < 0.002) continue;
        o.userData.lift = damp(o.userData.lift, goal, 14, dt);
        const inner = o.userData.inner as Group;
        inner.position.y = o.userData.lift * (tab === "packing" ? 0.35 : 0.5);
        inner.rotation.z = o.userData.lift * (tab === "packing" ? 0 : 0.07);
        busy = true;
      }
      return busy;
    });

    const loose = [...things].filter(([tab]) => SPEC[tab].on === "floor").map(([, o]) => o);
    const scene: CaseScene = {
      things,
      spot: (tab) => new Vector3(...((tall && SPEC[tab].tallLabel) || SPEC[tab].label)),
      hover(tab) {
        hot = tab;
        stage.wake();
      },
      setTop(px) {
        if (px === top) return;
        top = px;
        layout();
      },
      async open(fromBelt) {
        const latches = ["latch0", "latch1"].map((n) => box.getObjectByName(n)!);
        const settle = (o: Object3D, i: number) => {
          const inner = o.userData.inner as Group;
          inner.scale.setScalar(0.001);
          return stage.play(420, (x) => inner.scale.setScalar(Math.max(0.001, spring(x))), i * 70);
        };
        if (!fromBelt) {
          lid.rotation.z = Math.PI;
          await Promise.all(loose.map(settle));
          return;
        }
        for (const o of loose) (o.userData.inner as Group).scale.setScalar(0.001);
        // lands closed in the middle, then the hinge moves over as it opens
        const mid = tall ? new Vector3(0, 0, -W / 2) : new Vector3(-W / 2, 0, 0);
        await stage.play(380, (x) => {
          const e = ease(x);
          root.position.copy(mid).setY((1 - e) * 5);
          root.scale.setScalar(1 + (1 - e) * 0.25);
          root.rotation.z = (1 - e) * 0.15;
        });
        root.rotation.z = 0;
        await stage.play(200, (x) => latches.forEach((l) => (l.rotation.z = -ease(x) * 1.1)));
        const opening = stage.play(760, (x) => {
          const e = x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
          lid.rotation.z = Math.PI * e;
          root.position.copy(mid).multiplyScalar(1 - e);
        });
        await opening;
        await Promise.all(loose.map(settle));
      },
      async enter(tab) {
        const o = things.get(tab)!;
        diving = true;
        const to = new Vector3().setFromMatrixPosition(o.matrixWorld);
        const from = cam.position.clone();
        const near = to.clone().add(new Vector3(0, 5.2, 2.6));
        const at = new Vector3();
        await stage.play(420, (x) => {
          const e = x * x * (3 - 2 * x);
          cam.position.lerpVectors(from, near, e);
          cam.lookAt(at.lerpVectors(look, to, e));
        });
      },
    };
    return {
      scene,
      dispose() {
        drop(root);
        for (const o of things.values()) drop(o);
      },
    };
  };
}
