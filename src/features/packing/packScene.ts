/** The open suitcase as a packing list: compartments with what's in them, and what's still to pack on the floor. */
import { Box3, Group, Mesh, Plane, Raycaster, Vector2, Vector3, type MeshStandardMaterial, type Object3D } from "three";
import { caseColour } from "@/design/places";
import { SLOTS, type Slot } from "@/domain/packing";
import { fontReady } from "@/features/belt/tag";
import { cells, goodFor, tintFor } from "@/features/goods/goods";
import { CUBES } from "@/features/suitcase/caseScene";
import { letterPicture } from "@/features/suitcase/pictures";
import { drop, loadModels, make } from "@/three/models";
import { damp, ease, spring, type Stage } from "@/three/stage";

export interface Thing {
  id: string;
  text: string;
  qty: number;
  slot: Slot | null;
}
export interface PackScene {
  show(things: Thing[]): void;
  /** one compartment opened up, or the whole case */
  open(slot: Slot | null): void;
  /** the thing picked up; compartments wait for it */
  hold(id: string | null): void;
  hover(slot: Slot | null): void;
  /** px covered by panels */
  setFree(top: number, bottom: number): void;
  at(e: { clientX: number; clientY: number }): { thing: string | null; slot: Slot | null };
  /** moves the held thing under the pointer */
  drag(e: { clientX: number; clientY: number }): void;
  label(slot: Slot): Object3D;
}

const W = 5, H = 1.3;
/** each compartment's room (width, depth), its floor height, and how tall things may stand in it */
const ROOM: Record<Slot, { w: number; d: number; tall: number }> = {
  A: { w: 1.95, d: 2.6, tall: 1.1 }, B: { w: 1.95, d: 2.6, tall: 1.1 }, C: { w: 1.95, d: 2.6, tall: 1.1 }, D: { w: 1.95, d: 2.6, tall: 1.1 },
  pocket: { w: 4.2, d: 2.4, tall: 0.7 }, shoes: { w: 1.95, d: 2.6, tall: 1.1 }, wash: { w: 1.95, d: 2.6, tall: 1.1 }, loose: { w: 4.4, d: 1.1, tall: 0.8 }, hand: { w: 1.7, d: 1.0, tall: 1.4 },
};
/** most different things drawn in one compartment and on the floor; the lists always show all */
const MOST = 9, FLOOR = 15;

interface Placed { o: Group; inner: Group; to: Vector3; size: number; slot: Slot | null; key: string; pop: number; turn: number }

export function buildPack(tripId: string) {
  return async (stage: Stage): Promise<{ scene: PackScene; dispose: () => void }> => {
    const [parts, goods] = await Promise.all([loadModels("case"), loadModels("goods"), fontReady()]);
    const root = new Group();
    stage.world.add(root);
    const box = make(parts, "case", { tint: caseColour(tripId), tint2: "#2f3aa8" });
    box.position.x = W / 2 + 0.04;
    root.add(box);
    box.getObjectByName("lid")!.rotation.z = Math.PI;

    const slots = {} as Record<Slot, { g: Group; tray: Group; hold: Group; label: Group; flap: Object3D | null; lift: number; open: number }>;
    const add = (slot: Slot, x: number, z: number, y: number, model: Object3D | null, floor: number, labelAt: [number, number, number]) => {
      const g = new Group();
      g.position.set(x, y, z);
      const tray = new Group();
      const hold = new Group();
      hold.position.y = floor;
      const label = new Group();
      label.userData.at = labelAt;
      if (model) {
        tray.add(model);
        model.traverse((o) => (o.userData.slot = slot));
      }
      tray.add(hold, label);
      g.add(tray);
      root.add(g);
      slots[slot] = { g, tray, hold, label, flap: model?.getObjectByName("cubeFlap") ?? null, lift: 0, open: 0 };
      return g;
    };
    const cube = (tint: string, letter?: string) => {
      const m = make(parts, "cube", { tint, label: letterPicture(letter ?? "", false) });
      if (!letter) m.getObjectByName("cubeFlap")!.removeFromParent();
      return m;
    };
    const right = W / 2 + 0.04, left = -right;
    CUBES.forEach((c, i) => add(c.letter as Slot, right + (i % 2 ? 1.14 : -1.14), i < 2 ? -1.56 : 1.56, 0.16, cube(c.colour, c.letter), 0.14, [0, 1, 0.9]));
    const pocket = cube("#2f3aa8");
    pocket.scale.set(2.04, 0.62, 0.92);
    add("pocket", left, -1.72, 0.16, pocket, 0.1, [0, 0.7, 0.85]);
    add("shoes", left - 1.14, 1.42, 0.16, cube("#3a3f6b"), 0.14, [0, 0.9, 0.9]);
    add("wash", left + 1.14, 1.42, 0.16, cube("#8fe0dc"), 0.14, [0, 0.9, 0.9]);
    add("loose", right, 0, 1.24, null, 0, [0, 0.5, -0.85]);
    const bag = make(parts, "backpack", { tint: "#1f7fd6", tint2: "#ffc629" });
    const hand = add("hand", 0, 0, 0, bag, 1.45, [0, 0.9, 0.85]);
    root.remove(hand);
    stage.world.add(hand);

    // how big each model is, so things can be fitted to their space
    const bounds = new Map<string, Box3>();
    const boundOf = (name: string) => {
      let b = bounds.get(name);
      if (!b) bounds.set(name, (b = new Box3().setFromObject(goods.get(name)!)));
      return b;
    };
    const placed = new Map<string, Placed>();
    let things: Thing[] = [];
    let opened: Slot | null = null;
    let hot: Slot | null = null;
    let held: string | null = null;
    let dragging: Vector3 | null = null;
    let tall = false;
    let free = { top: 0, bottom: 0 };
    let spots: Vector3[] = [];

    const makeThing = (t: Thing): Placed => {
      const name = goodFor(t.text);
      const b = boundOf(name);
      const size = Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
      const o = new Group(), inner = new Group();
      o.add(inner);
      const many = Math.min(t.qty, 4);
      for (let i = 0; i < many; i++) {
        const m = make(goods, name, { tint: tintFor(t.text) });
        m.position.set(-(b.min.x + b.max.x) / 2 + (i % 2) * 0.05, -b.min.y + i * (b.max.y - b.min.y) * 0.92, -(b.min.z + b.max.z) / 2 - (i % 2) * 0.04);
        inner.add(m);
      }
      inner.traverse((x) => (x.userData.thing = t.id));
      o.userData.high = (b.max.y - b.min.y) * (1 + 0.92 * (many - 1));
      o.userData.wide = size;
      return { o, inner, to: new Vector3(), size: 1, slot: null, key: `${name}|${t.text}|${many}`, pop: 0, turn: 0 };
    };
    const seat = (p: Placed, parent: Object3D, at: Vector3, room: number, high: number) => {
      const wide = p.o.userData.wide as number, h = p.o.userData.high as number;
      p.size = Math.min((room * 0.94) / wide, high / h, 1.25);
      p.to.copy(at);
      if (p.o.parent !== parent) parent.attach(p.o); // keeps it where it is on screen, then it glides over
    };

    const arrange = () => {
      const by = new Map<Slot | null, Thing[]>();
      for (const t of things) by.set(t.slot, [...(by.get(t.slot) ?? []), t]);
      const seen = new Set<string>();
      for (const [slot, list] of by) {
        const drawn = list.slice(0, slot ? MOST : FLOOR);
        const lay = slot ? cells(drawn.length, ROOM[slot].w, ROOM[slot].d) : [];
        drawn.forEach((t, i) => {
          seen.add(t.id);
          let p = placed.get(t.id);
          const fresh = makeKey(t);
          if (p && p.key !== fresh) {
            drop(p.o);
            p = undefined;
          }
          if (!p) {
            p = makeThing(t);
            placed.set(t.id, p);
            (slot ? slots[slot].hold : stage.world).add(p.o);
            const at = slot ? new Vector3(lay[i].x, 1.2, lay[i].z) : (spots[i] ?? new Vector3()).clone().setY(1.4);
            p.o.position.copy(at);
            p.o.scale.setScalar(0.001);
          }
          p.slot = slot;
          p.turn = slot ? (tall && slot !== "hand" ? 90 : 0) : ((i * 37) % 24) - 12;
          if (slot) seat(p, slots[slot].hold, new Vector3(lay[i].x, 0, lay[i].z), lay[i].size, ROOM[slot].tall);
          else seat(p, stage.world, spots[i] ?? new Vector3(), tall ? 1.35 : 1.45, 1.7);
        });
      }
      for (const [id, p] of placed)
        if (!seen.has(id)) {
          drop(p.o);
          placed.delete(id);
        }
      stage.wake();
    };
    const makeKey = (t: Thing) => `${goodFor(t.text)}|${t.text}|${Math.min(t.qty, 4)}`;

    const cam = stage.camera;
    cam.fov = 26;
    const eye = new Vector3(), look = new Vector3(), wantEye = new Vector3(), wantLook = new Vector3();
    let shift = 0, wantShift = 0, first = true;
    const aim = () => {
      const pitch = tall ? 1.08 : 0.94;
      const clear = Math.max(180, stage.height - free.top - free.bottom);
      const tan = Math.tan((cam.fov * Math.PI) / 360);
      let wide = tall ? 7.9 : 11.2, deep = tall ? 15.4 : 11.4;
      wantLook.set(0, 0.3, tall ? 2.3 : 2);
      if (opened) {
        slots[opened].label.getWorldPosition(wantLook);
        wantLook.y = 0.6;
        if (opened !== "hand") wantLook.z -= 0.6;
        wide = opened === "pocket" || opened === "loose" ? 6.4 : 4.6;
        deep = 4.4;
      }
      const far = Math.max(wide / (2 * tan * (stage.width / stage.height)), (deep * Math.sin(pitch) * stage.height) / (2 * tan * clear)) + 1.2;
      wantEye.set(wantLook.x, wantLook.y + Math.sin(pitch) * far, wantLook.z + Math.cos(pitch) * far);
      wantShift = (free.bottom - free.top) / 2;
      cam.far = 200;
      if (first || stage.reduced) {
        eye.copy(wantEye);
        look.copy(wantLook);
        shift = wantShift;
      }
      stage.wake();
    };
    const layout = () => {
      const was = tall;
      tall = stage.width / Math.max(180, stage.height - free.top) < 0.86;
      root.rotation.y = tall ? -Math.PI / 2 : 0;
      for (const s of SLOTS) {
        // labels hang on the edge nearest the reader, whichever way the case lies
        const [x, y, z] = slots[s].label.userData.at as [number, number, number];
        slots[s].label.position.set(tall && s !== "hand" ? z * 0.75 : x, y, tall && s !== "hand" ? -x : z);
      }
      hand.position.set(tall ? -2.5 : -4.1, 0, tall ? 7.1 : 5.3);
      hand.rotation.y = 0.2;
      spots = tall
        ? Array.from({ length: FLOOR }, (_, i) => new Vector3(-0.65 + (i % 3) * 1.55, 0, 6.2 + Math.floor(i / 3) * 1.6))
        : Array.from({ length: FLOOR }, (_, i) => new Vector3(-2 + (i % 5) * 1.6, 0, 4.7 + Math.floor(i / 5) * 1.65));
      // letters and labels stay upright when the case turns
      if (was !== tall || first)
        CUBES.forEach((c) => {
          slots[c.letter as Slot].tray.traverse((o) => {
            for (const m of (o.userData.own as MeshStandardMaterial[] | undefined) ?? []) {
              if (!m.map) continue;
              m.map.dispose();
              m.map = letterPicture(c.letter, tall);
              m.needsUpdate = true;
            }
          });
        });
      stage.shadowArea(tall ? 11 : 10, new Vector3(0, 0, 2));
      aim();
      first = false;
      if (things.length) arrange();
    };
    stage.onResize = layout;
    layout();

    const ray = new Raycaster();
    const plane = new Plane(new Vector3(0, 1, 0), -1.9);
    stage.tick((dt) => {
      let busy = false;
      for (const s of SLOTS) {
        const c = slots[s];
        const lift = opened === s ? 0.5 : hot === s || (held && hot === s) ? 0.28 : 0;
        const swing = opened === s ? 1.95 : (held && hot === s) || hot === s ? 0.55 : 0;
        if (Math.abs(c.lift - lift) > 0.002 || Math.abs(c.open - swing) > 0.003) {
          c.lift = damp(c.lift, lift, 12, dt);
          c.open = damp(c.open, swing, 9, dt);
          if (s !== "hand") c.tray.position.y = c.lift;
          if (c.flap) c.flap.rotation.x = -c.open;
          busy = true;
        }
      }
      for (const [id, p] of placed) {
        const up = held === id;
        const to = up && dragging ? p.o.parent!.worldToLocal(dragging.clone()) : p.to;
        const y = to.y + (up && !dragging ? 0.55 : 0);
        p.pop = Math.min(1, p.pop + dt * 2.6);
        const s = Math.max(0.001, p.size * spring(p.pop) * (up ? 1.12 : 1));
        const o = p.o;
        // a hop on the way, so things clear the rims
        const gone = Math.hypot(o.position.x - to.x, o.position.z - to.z);
        const goalY = y + (up ? 0 : Math.min(1.6, gone * 0.7));
        const speed = up && dragging ? 26 : 9;
        const far = gone + Math.abs(o.position.y - goalY);
        const turn = (p.turn * Math.PI) / 180;
        // a closed cube hides what's in it: no need to draw it
        o.visible = !p.slot || !slots[p.slot].flap || slots[p.slot].open > 0.1 || far > 0.12;
        if (far < 0.004 && Math.abs(o.scale.x - s) < 0.002 && Math.abs(o.rotation.y - turn) < 0.01 && p.pop === 1) continue;
        o.position.set(damp(o.position.x, to.x, speed, dt), damp(o.position.y, goalY, speed, dt), damp(o.position.z, to.z, speed, dt));
        o.rotation.set(damp(o.rotation.x, 0, 9, dt), damp(o.rotation.y, turn, 9, dt), damp(o.rotation.z, up ? 0.12 : 0, 9, dt));
        o.scale.setScalar(p.pop < 1 ? s : damp(o.scale.x, s, 12, dt));
        busy = true;
      }
      if (eye.distanceTo(wantEye) > 0.01 || look.distanceTo(wantLook) > 0.01 || Math.abs(shift - wantShift) > 0.5) {
        const k = 1 - Math.exp(-6 * dt);
        eye.lerp(wantEye, k);
        look.lerp(wantLook, k);
        shift += (wantShift - shift) * k;
        busy = true;
      }
      cam.setViewOffset(stage.width, stage.height, 0, shift, stage.width, stage.height);
      cam.position.copy(eye);
      cam.lookAt(look);
      return busy;
    });

    // it lands and opens the first time the tab is shown
    const lid = box.getObjectByName("lid")!;
    void stage.play(620, (x) => {
      lid.rotation.z = Math.PI * ease(x);
      for (const s of ["pocket", "shoes", "wash"] as const) slots[s].g.visible = x > 0.85;
    });

    const scene: PackScene = {
      show(next) {
        things = next;
        arrange();
      },
      open(slot) {
        opened = slot;
        aim();
      },
      hold(id) {
        held = id;
        if (!id) dragging = null;
        stage.wake();
      },
      hover(slot) {
        if (hot === slot) return;
        hot = slot;
        stage.wake();
      },
      setFree(top, bottom) {
        if (free.top === top && free.bottom === bottom) return;
        free = { top, bottom };
        layout();
      },
      at(e) {
        const hits = stage.hit(e, [...placed.values()].filter((p) => p.o.visible && !(dragging && p.o === placed.get(held ?? "")?.o)).map((p) => p.o).concat(SLOTS.map((s) => slots[s].g)));
        let thing: string | null = null, slot: Slot | null = null;
        for (const h of hits) {
          if (!(h.object instanceof Mesh)) continue;
          const u = h.object.userData as { thing?: string; slot?: Slot };
          if (u.thing) {
            thing ??= slot ? null : u.thing;
            slot ??= placed.get(u.thing)?.slot ?? null;
          } else if (u.slot) slot ??= u.slot;
          if (slot) break;
        }
        return { thing, slot };
      },
      drag(e) {
        const b = stage.renderer.domElement.getBoundingClientRect();
        ray.setFromCamera(new Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), cam);
        dragging = ray.ray.intersectPlane(plane, new Vector3());
        stage.wake();
      },
      label: (slot) => slots[slot].label,
    };
    return {
      scene,
      dispose() {
        for (const p of placed.values()) drop(p.o);
        drop(root);
        drop(hand);
      },
    };
  };
}
