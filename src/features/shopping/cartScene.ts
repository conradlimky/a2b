/** The shopping cart (M25): what's still to buy lies in it, what's bought stands beside it, the open thing floats above. */
import { Group, Vector3 } from "three";
import { cells } from "@/features/goods/goods";
import { looks, makeThing, type Item3D } from "@/features/goods/thing";
import { drop, loadModels, make } from "@/three/models";
import { damp, ease, spring, type Stage } from "@/three/stage";

export interface CartThing extends Item3D {
  done: boolean;
}
export interface CartScene {
  show(things: CartThing[]): void;
  open(id: string | null): void;
  hover(id: string | null): void;
  setFree(top: number, bottom: number): void;
  at(e: { clientX: number; clientY: number }): string | null;
  /** follows the hovered thing, for its name */
  tip: Group;
}

/** things to a layer, layers in the cart, and bought things on the floor; the list always shows all */
const LAYER = 10, LAYERS = 3, FLOOR = 14;
interface Placed { o: Group; wide: number; high: number; to: Vector3; size: number; key: string; pop: number; turn: number }

export async function buildCart(stage: Stage): Promise<{ scene: CartScene; dispose: () => void }> {
  const goods = await loadModels("goods");
  const cart = new Group();
  const body = make(goods, "cart");
  cart.add(body);
  cart.rotation.y = 0.32;
  stage.world.add(cart);
  const tip = new Group();
  stage.world.add(tip);
  const wheels = ["wheel0a", "wheel0b", "wheel1a", "wheel1b"].map((n) => body.getObjectByName(n)!);

  const placed = new Map<string, Placed>();
  let things: CartThing[] = [];
  let opened: string | null = null, hot: string | null = null;
  let tall = false, first = true;
  let free = { top: 0, bottom: 0 };

  const arrange = () => {
    // the open thing is always there, in place of the last one that fits
    const fit = (done: boolean, n: number) => {
      const all = things.filter((t) => t.done === done);
      const late = all.slice(n).find((t) => t.id === opened);
      return late ? [...all.slice(0, n - 1), late] : all.slice(0, n);
    };
    const inCart = fit(false, LAYER * LAYERS);
    const bought = fit(true, FLOOR);
    const perRow = tall ? 4 : 7;
    const seen = new Set<string>();
    const put = (t: CartThing, to: Vector3, room: number, high: number, turn: number) => {
      seen.add(t.id);
      const key = looks(t);
      let p = placed.get(t.id);
      if (p && p.key !== key) {
        drop(p.o);
        p = undefined;
      }
      const parent = t.done ? stage.world : cart;
      if (!p) {
        p = { ...makeThing(goods, t), to, size: 1, key, pop: 0, turn };
        placed.set(t.id, p);
        parent.add(p.o);
        p.o.position.copy(to).setY(to.y + 4.5);
      }
      p.to.copy(to);
      p.turn = turn;
      p.size = Math.min((room * 0.94) / p.wide, high / p.high, 1.2);
      if (p.o.parent !== parent) parent.attach(p.o);
    };
    for (let l = 0; l * LAYER < inCart.length; l++) {
      const layer = inCart.slice(l * LAYER, (l + 1) * LAYER);
      cells(layer.length, 4.5, 2.2).forEach((c, i) => put(layer[i], new Vector3(c.x, 2.72 + l * 0.9, c.z), c.size, l * LAYER + LAYER < inCart.length ? 0.9 : 1.6, (((i * 53) % 30) - 15) * 0.02));
    }
    bought.forEach((t, i) => put(t, new Vector3(((i % perRow) - (perRow - 1) / 2) * 1.5, 0, 3.4 + Math.floor(i / perRow) * 1.6), 1.4, 1.5, (((i * 37) % 24) - 12) * 0.02));
    for (const [id, p] of placed)
      if (!seen.has(id)) {
        drop(p.o);
        placed.delete(id);
      }
    aim();
  };

  const cam = stage.camera;
  cam.fov = 26;
  const eye = new Vector3(), look = new Vector3(), wantEye = new Vector3(), wantLook = new Vector3();
  let shift = 0, wantShift = 0;
  const aim = () => {
    const rows = Math.ceil(Math.min(FLOOR, things.filter((t) => t.done).length) / (tall ? 4 : 7));
    const clear = Math.max(200, stage.height - free.top - free.bottom);
    const tan = Math.tan((cam.fov * Math.PI) / 360);
    const wide = opened ? 5.4 : tall ? 7.6 : 10.5, high = opened ? 4.6 : 7.4 + rows * 1.1;
    const far = Math.max(wide / (2 * tan * (stage.width / stage.height)), (high * stage.height) / (2 * tan * clear)) + 2;
    const pitch = 0.6;
    wantLook.set(0, opened ? 6.3 : 2.8, opened ? 0 : rows * 0.8);
    wantEye.set(0, wantLook.y + Math.sin(pitch) * far, wantLook.z + Math.cos(pitch) * far);
    wantShift = (free.bottom - free.top) / 2;
    if (first || stage.reduced) {
      eye.copy(wantEye);
      look.copy(wantLook);
      shift = wantShift;
      first = false;
    }
    stage.wake();
  };
  stage.onResize = () => {
    tall = stage.width / stage.height < 0.8;
    stage.shadowArea(10, new Vector3(0, 0, 1.5));
    arrange();
  };
  stage.onResize();

  const up = new Vector3();
  stage.tick((dt, t) => {
    let busy = false;
    for (const [id, p] of placed) {
      const o = p.o, showing = opened === id;
      if (showing) o.parent!.worldToLocal(up.set(0, 6.1 + (stage.reduced ? 0 : Math.sin(t * 1.6) * 0.12), 0));
      const to = showing ? up : p.to;
      p.pop = Math.min(1, p.pop + dt * 2.4);
      const size = Math.max(0.001, showing ? Math.min(2.4 / p.wide, 2.6 / p.high) : p.size * spring(p.pop) * (hot === id ? 1.14 : 1));
      const gone = Math.hypot(o.position.x - to.x, o.position.z - to.z);
      // over the rim, not through the wires
      const y = to.y + (showing ? 0 : (hot === id ? 0.22 : 0) + (gone > 0.4 ? Math.min(3.2, gone * 1.1) : 0));
      const far = gone + Math.abs(o.position.y - y);
      if (!showing && far < 0.004 && Math.abs(o.scale.x - size) < 0.003 && Math.abs(o.rotation.y - p.turn) < 0.01 && p.pop === 1) continue;
      o.position.set(damp(o.position.x, to.x, 7, dt), damp(o.position.y, y, 7, dt), damp(o.position.z, to.z, 7, dt));
      o.scale.setScalar(damp(o.scale.x, size, 9, dt));
      // the open thing leans to the reader and sways
      const inCart = o.parent === cart ? cart.rotation.y : 0;
      o.rotation.y = damp(o.rotation.y, showing ? (stage.reduced ? 0 : Math.sin(t * 0.9) * 0.55) - inCart : p.turn, showing ? 5 : 8, dt);
      o.rotation.x = damp(o.rotation.x, showing ? 0.35 : 0, 6, dt);
      busy ||= !showing || !stage.reduced || far > 0.004;
    }
    const over = hot ? placed.get(hot) : null;
    if (over) {
      over.o.getWorldPosition(tip.position);
      tip.position.y += over.high * over.o.scale.x + 0.35;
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

  void stage.play(900, (x) => {
    const left = (1 - ease(x)) * 15;
    cart.position.x = -left;
    for (const w of wheels) w.rotation.z = left / 0.42;
  });

  return {
    scene: {
      show(next) {
        things = next;
        arrange();
      },
      open(id) {
        opened = id;
        arrange();
      },
      hover(id) {
        if (hot === id) return;
        hot = id;
        stage.wake();
      },
      setFree(top, bottom) {
        if (free.top === top && free.bottom === bottom) return;
        free = { top, bottom };
        aim();
      },
      at: (e) => (stage.hit(e, [...placed.values()].map((p) => p.o))[0]?.object.userData.thing as string | undefined) ?? null,
      tip,
    },
    dispose() {
      for (const p of placed.values()) drop(p.o);
      drop(cart);
    },
  };
}
