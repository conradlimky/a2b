/** A handful of the app's 3D things on a page's coloured ground: they drop in, lean after the pointer, and hop when touched. */
import { Group, Vector3 } from "three";
import { damp, spring, type Stage } from "./stage";
import { drop, loadModels, make, type Look, type ModelFile } from "./models";

export interface Toy {
  file: ModelFile;
  name: string;
  /** where it stands, in tenths of a metre; the middle of the picture is 0, 0 */
  at: [x: number, z: number, y?: number];
  size?: number;
  /** degrees */
  turn?: number;
  look?: Look;
}

export const buildToys = (toys: Toy[], width: number, height: number) => async (stage: Stage) => {
  const files = [...new Set(toys.map((t) => t.file))];
  const parts = new Map(await Promise.all(files.map(async (f) => [f, await loadModels(f)] as const)));
  const set = new Group();
  stage.world.add(set);
  const all = toys.map((t, i) => {
    const o = make(parts.get(t.file)!, t.name, t.look);
    o.position.set(t.at[0], t.at[2] ?? 0, t.at[1]);
    o.scale.setScalar(0.001);
    o.userData.id = i;
    set.add(o);
    return { o, y: t.at[2] ?? 0, size: t.size ?? 1, turn: ((t.turn ?? 0) * Math.PI) / 180, in: -i * 0.09, hop: 1 };
  });
  const cam = stage.camera;
  cam.fov = 24;
  const lean = { x: 0, y: 0, toX: 0, toY: 0 };
  stage.onResize = () => {
    const tan = Math.tan((cam.fov * Math.PI) / 360);
    const far = Math.max(width / (2 * tan * (stage.width / stage.height)), height / (2 * tan)) + 3;
    cam.position.set(0, 1.6 + far * 0.5, far * 0.866);
    cam.lookAt(new Vector3(0, 1.6, 0));
    stage.shadowArea(Math.max(width, height) * 0.7, new Vector3());
    stage.wake();
  };
  stage.onResize();
  stage.tick((dt) => {
    let busy = false;
    for (const t of all) {
      if (t.in < 1) {
        t.in = stage.reduced ? 1 : Math.min(1, t.in + dt * 1.7);
        const x = Math.max(0, t.in);
        t.o.scale.setScalar(Math.max(0.001, t.size * spring(x)));
        t.o.position.y = t.y + (1 - x) ** 2 * 3;
        t.o.rotation.y = t.turn + (1 - x) * 1.2;
        busy = true;
      } else if (t.hop < 1) {
        t.hop = Math.min(1, t.hop + dt * 1.6);
        t.o.position.y = t.y + Math.sin(t.hop * Math.PI) * 1.1;
        t.o.rotation.y = t.turn + (1 - (1 - t.hop) ** 3) * Math.PI * 2;
        busy = true;
      }
    }
    lean.x = damp(lean.x, lean.toX, 5, dt);
    lean.y = damp(lean.y, lean.toY, 5, dt);
    set.rotation.set(lean.y * 0.08, lean.x * 0.22, 0);
    return busy || Math.abs(lean.x - lean.toX) + Math.abs(lean.y - lean.toY) > 0.002;
  });
  const follow = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || stage.reduced) return;
    lean.toX = (e.clientX / innerWidth) * 2 - 1;
    lean.toY = (e.clientY / innerHeight) * 2 - 1;
    stage.wake();
  };
  addEventListener("pointermove", follow, { passive: true });
  return {
    scene: {
      touch(e: { clientX: number; clientY: number }) {
        const t = all[stage.pick(e, all.map((x) => x.o))?.userData.id as number];
        if (!t || t.hop < 1 || stage.reduced) return;
        t.hop = 0;
        stage.wake();
      },
    },
    dispose() {
      removeEventListener("pointermove", follow);
      for (const t of all) drop(t.o);
    },
  };
};
