/** The mini city: toy buildings on a board, streets between them, each day's route and numbered pins on top. */
import {
  Box3, BoxGeometry, BufferGeometry, Color, Euler, ExtrudeGeometry, Float32BufferAttribute, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  MOUSE, Quaternion, Shape, Sprite, SpriteMaterial, TOUCH, Vector3, type Material, type Object3D,
} from "three";
import { MapControls } from "three/examples/jsm/controls/MapControls.js";
import { INK } from "@/design/places";
import { fontReady, FONT } from "@/features/belt/tag";
import type { MapContent } from "@/features/map/features";
import { textOn } from "@/lib/colour";
import { draw, loadModels, make } from "@/three/models";
import { damp, type Stage } from "@/three/stage";
import type { CityPlan, Filler, Plot } from "./layout";

export interface CityScene {
  /** pins and routes; the ground plan stays */
  show(content: MapContent): void;
  /** one day's stops grow and the camera goes there; null = the whole trip */
  focus(dayId: string | null, fly?: boolean): void;
  highlight(stopId: string | null, selected: string | null): void;
  zoom(by: number): void;
  /** the stop under a pointer: the one on the focused day if there are several */
  at(e: { clientX: number; clientY: number }): string | null;
  /** an empty object at a plot's roof, to pin a label to */
  roof(stopId: string): Object3D | null;
}

const up = new Vector3(0, 1, 0);

/** the merged meshes of a model, each with its place inside the model */
function pieces(model: Object3D): { mesh: Mesh; local: Matrix4 }[] {
  model.updateMatrixWorld(true);
  const out: { mesh: Mesh; local: Matrix4 }[] = [];
  model.traverse((o) => o instanceof Mesh && out.push({ mesh: o, local: o.matrixWorld.clone() }));
  return out;
}

/** a flat strip along points, `w` wide */
function strip(points: Vector3[], w: number, y: number, dashed = false): BufferGeometry {
  const v: number[] = [], ix: number[] = [];
  let along = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const d = b.clone().sub(a);
    const len = d.length();
    along += len;
    if (len < 1e-4 || (dashed && Math.floor(along / 0.42) % 2)) continue;
    const n = d.normalize().cross(up).multiplyScalar(w / 2);
    const k = v.length / 3;
    for (const [p, s] of [[a, 1], [a, -1], [b, 1], [b, -1]] as const) v.push(p.x + n.x * s, y, p.z + n.z * s);
    ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    // round joints
    const c = v.length / 3;
    v.push(b.x, y, b.z);
    for (let j = 0; j <= 10; j++) v.push(b.x + Math.cos((j / 10) * 6.283) * (w / 2), y, b.z + Math.sin((j / 10) * 6.283) * (w / 2));
    for (let j = 0; j < 10; j++) ix.push(c, c + j + 2, c + j + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(v, 3));
  g.setIndex(ix);
  return g;
}

/** a hop from plot to plot, bowed a little so days on the same street stay apart */
function hop(a: Vector3, b: Vector3, bow: number): Vector3[] {
  const side = b.clone().sub(a).cross(up).multiplyScalar(bow);
  const out: Vector3[] = [];
  const n = Math.max(6, Math.ceil(a.distanceTo(b) / 0.21));
  for (let i = 0; i <= n; i++) out.push(a.clone().lerp(b, i / n).addScaledVector(side, Math.sin((i / n) * Math.PI)));
  return out;
}

function board(plan: CityPlan, snowy: boolean): Group {
  const g = new Group();
  const { x, z } = plan.half, r = 2.4;
  const slab = (grow: number, depth: number, colour: string, y: number) => {
    const s = new Shape();
    const w = x + grow, d = z + grow, c = r + grow;
    s.moveTo(-w + c, -d).lineTo(w - c, -d).quadraticCurveTo(w, -d, w, -d + c).lineTo(w, d - c).quadraticCurveTo(w, d, w - c, d).lineTo(-w + c, d).quadraticCurveTo(-w, d, -w, d - c).lineTo(-w, -d + c).quadraticCurveTo(-w, -d, -w + c, -d);
    const m = new Mesh(new ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 }), new MeshStandardMaterial({ color: colour, roughness: 0.9 }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.receiveShadow = m.castShadow = true;
    g.add(m);
  };
  slab(0.35, 0.7, INK, -0.86);
  slab(0, 0.8, snowy ? "#cfe0f6" : "#bfe39b", -0.8);
  const street = new MeshStandardMaterial({ color: snowy ? "#f7faff" : "#f6f0df", roughness: 0.95 });
  for (const [a, b] of plan.streets) {
    const p = plan.plots[a], q = plan.plots[b];
    const m = new Mesh(strip([new Vector3(p.x, 0, p.z), new Vector3(q.x, 0, q.z)], 0.95, 0.012), street);
    m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

const pinPictures = new Map<string, SpriteMaterial>();
function pinMaterial(glyph: string, colour: string): SpriteMaterial {
  const key = `${glyph}|${colour}`;
  let m = pinPictures.get(key);
  if (!m) {
    const map = draw(96, 96, (c) => {
      const disc = (r: number, f: string) => {
        c.fillStyle = f;
        c.beginPath();
        c.arc(48, 48, r, 0, 7);
        c.fill();
      };
      disc(46, INK);
      disc(41, "#ffffff");
      disc(35, colour);
      c.fillStyle = textOn(colour);
      c.font = `800 ${glyph.length > 2 ? 30 : 40}px ${FONT}`;
      c.textAlign = "center";
      c.fillText(glyph, 48, glyph.length > 2 ? 59 : 62);
    });
    map.flipY = true;
    m = new SpriteMaterial({ map, depthTest: false, sizeAttenuation: false, toneMapped: false });
    pinPictures.set(key, m);
  }
  return m;
}

export function buildCity(plan: CityPlan, opts: { snowy: boolean; blossom: boolean }) {
  return async (stage: Stage): Promise<{ scene: CityScene; dispose: () => void }> => {
    // a landmark's file is fetched only when the plan has one of that city's; without it the shared building stands in
    const ids = [...new Set(plan.plots.flatMap((p) => (p.model.includes("/") ? [p.model.split("/")[0]] : [])))];
    const [shared, own] = await Promise.all([loadModels("city"), Promise.all(ids.map((id) => loadModels(`cities/${id}`).catch(() => null))), fontReady()]);
    const parts = new Map(shared);
    ids.forEach((id, i) => own[i]?.forEach((o, name) => parts.set(`${id}/${name}`, o)));
    const cam = stage.camera;
    cam.fov = 28;
    const floor = board(plan, opts.snowy);
    stage.world.add(floor);
    stage.setFloor(-0.86);
    stage.shadowArea(Math.max(plan.half.x, plan.half.z) * 1.25);

    // nameless flats and trees never change: one batch per model
    const still: InstancedMesh[] = [];
    const tree = opts.blossom ? "cherry" : opts.snowy ? "treeB" : "treeA";
    const byModel = Map.groupBy(plan.fillers, (f: Filler) => (f.model === "tree" ? tree : f.model));
    const m4 = new Matrix4(), q = new Quaternion(), e = new Euler();
    for (const [name, list] of byModel)
      for (const { mesh, local } of pieces(make(parts, name))) {
        const im = new InstancedMesh(mesh.geometry, mesh.material as Material, list.length);
        list.forEach((f, i) => im.setMatrixAt(i, m4.compose(new Vector3(f.x, 0, f.z), q.setFromEuler(e.set(0, f.turn, 0)), new Vector3(f.size, f.size, f.size)).multiply(local)));
        im.castShadow = im.receiveShadow = true;
        stage.world.add(im);
        still.push(im);
      }

    // the trip's own places: also in batches, but each can grow, shrink and hop
    interface Built { plot: Plot; batch: { im: InstancedMesh; local: Matrix4 }[]; slot: number; size: number; goal: number; tall: number; wide: number; top: Group; grow: number }
    const built: Built[] = new Array(plan.plots.length);
    const drawn = (p: Plot) => (parts.has(p.model) ? p.model : p.plain);
    for (const [name, idx] of Map.groupBy([...plan.plots.keys()], (i) => drawn(plan.plots[i]))) {
      const ps = pieces(make(parts, name));
      const box = new Box3();
      for (const { mesh, local } of ps) box.union((mesh.geometry.boundingBox ?? (mesh.geometry.computeBoundingBox(), mesh.geometry.boundingBox!)).clone().applyMatrix4(local));
      const tall = box.max.y;
      // a landmark is pointed at over all of its ground; the shared buildings keep their one size
      const wide = name.includes("/") ? Math.max(2.1, 2 * Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z)) : 2.1;
      const batch = ps.map(({ mesh, local }) => {
        const im = new InstancedMesh(mesh.geometry, mesh.material as Material, idx.length);
        im.castShadow = im.receiveShadow = true;
        im.frustumCulled = false;
        stage.world.add(im);
        return { im, local };
      });
      idx.forEach((i, slot) => {
        const plot = plan.plots[i];
        const top = new Group();
        top.position.set(plot.x, tall + 0.2, plot.z);
        stage.world.add(top);
        built[i] = { plot, batch, slot, size: 1, goal: 1, tall, wide, top, grow: stage.reduced ? 1 : -0.012 * i };
      });
    }
    const batches = new Set(built.flatMap((b) => b.batch.map((x) => x.im)));
    // simple blocks to point at instead of thousands of triangles
    const targets = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial(), Math.max(1, built.length));
    built.forEach((b, i) => targets.setMatrixAt(i, m4.makeScale(b.wide, b.tall, b.wide).setPosition(b.plot.x, b.tall / 2, b.plot.z)));
    targets.visible = false;
    stage.renderer.domElement.dataset.cityLandmarks = [...new Set(plan.plots.map(drawn).filter((m) => m.includes("/")))].sort().join(" ");
    targets.updateMatrixWorld(true);
    stage.scene.add(targets);

    const write = (b: Built) => {
      const g = b.grow >= 1 ? 1 : b.grow <= 0 ? 0.001 : 1 + 2.4 * (b.grow - 1) ** 3 + 1.4 * (b.grow - 1) ** 2;
      const s = b.size * g;
      m4.compose(new Vector3(b.plot.x, 0, b.plot.z), q.setFromEuler(e.set(0, b.plot.turn, 0)), new Vector3(s, s, s));
      for (const { im, local } of b.batch) im.setMatrixAt(b.slot, m4.clone().multiply(local));
      b.top.position.y = b.tall * s + 0.2;
    };
    built.forEach(write);

    const routes = new Group();
    const pins = new Group();
    stage.world.add(routes, pins);
    let content: MapContent = { stops: [], bookings: [], routes: [], dayPoints: {} };
    let day: string | null = null;
    let hot: string | null = null;
    let chosen: string | null = null;
    const walker = make(parts, "walker");
    walker.scale.setScalar(0.62);
    walker.visible = false;
    stage.world.add(walker);
    let walk: { path: Vector3[]; at: number } | null = null;

    const plotAt = (id: string | null) => (id == null ? undefined : built[plan.plotOf.get(id) ?? -1]);
    const paths = new Map<string, Vector3[]>();

    const dress = () => {
      // how big each building stands, and which pins and routes show
      const dayPlots = new Set(content.stops.filter((s) => s.dayId === day).map((s) => plan.plotOf.get(s.id)));
      const shown = new Set(pins.children.map((o) => plan.plotOf.get(o.userData.id as string)));
      const lit = plotAt(hot) ?? null, sel = plotAt(chosen) ?? null;
      built.forEach((b, i) => {
        const near = day ? (dayPlots.has(i) ? 1.18 : shown.has(i) ? 1 : 0.62) : 1;
        b.goal = near * (b === lit ? 1.16 : b === sel ? 1.08 : 1);
      });
      const px = (2 * Math.tan((cam.fov * Math.PI) / 360)) / stage.height;
      for (const o of pins.children) {
        const s = o as Sprite;
        const { dayId, id, row } = s.userData as { dayId?: string; id: string; row: number };
        const own = day != null && dayId === day;
        // one pin a place, except that the focused day shows all of its own
        s.visible = own || id === hot || id === chosen || (row < 1 && !(day && dayPlots.has(plan.plotOf.get(id))));
        const big = id === hot || id === chosen ? 1.35 : 1;
        s.scale.setScalar((own ? 34 : 23) * big * px);
        s.renderOrder = big > 1 ? 9 : own ? 7 : 5;
      }
      stage.renderer.domElement.dataset.cityPins = String(pins.children.filter((o) => o.visible).length);
      stage.wake();
    };

    const controls = new MapControls(cam, stage.renderer.domElement);
    controls.enableDamping = !stage.reduced;
    controls.dampingFactor = 0.12;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = 1.25;
    controls.mouseButtons = { LEFT: MOUSE.PAN, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.ROTATE };
    controls.touches = { ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_ROTATE };
    let steer = 0;
    controls.addEventListener("change", () => stage.wake());
    controls.addEventListener("start", () => {
      flight = null;
      steer = 1;
      stage.wake();
    });
    controls.addEventListener("end", () => void (steer = 0.6));
    controls.addEventListener("change", () => {
      const t = controls.target;
      t.x = MathUtils.clamp(t.x, -plan.half.x, plan.half.x);
      t.z = MathUtils.clamp(t.z, -plan.half.z, plan.half.z);
      t.y = 0;
    });

    let flight: { to: Vector3; look: Vector3 } | null = null;
    const TURN = 0.26;
    const frame = (pts: { x: number; z: number }[], pad: number, fly: boolean) => {
      const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z);
      const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, z0 = Math.min(...zs) - pad, z1 = Math.max(...zs) + pad;
      const look = new Vector3((x0 + x1) / 2, 0.6, (z0 + z1) / 2);
      // a tall pane looks down more steeply, so the city fills more of it
      const PITCH = cam.aspect < 1.1 ? 1.02 : 0.86;
      const wide = (x1 - x0) * Math.cos(TURN) + (z1 - z0) * Math.sin(TURN);
      const deep = ((x1 - x0) * Math.sin(TURN) + (z1 - z0) * Math.cos(TURN)) * Math.sin(PITCH) + 2.4;
      const tan = Math.tan((cam.fov * Math.PI) / 360);
      const far = Math.max((wide / (2 * tan * cam.aspect)) * 1.08, (deep / (2 * tan)) * 1.04) + deep * 0.3;
      const to = new Vector3(Math.sin(TURN) * Math.cos(PITCH) * far, Math.sin(PITCH) * far, Math.cos(TURN) * Math.cos(PITCH) * far).add(look);
      if (fly && !stage.reduced) flight = { to, look };
      else {
        flight = null;
        cam.position.copy(to);
        controls.target.copy(look);
        controls.update();
      }
      stage.wake();
    };
    const overview = (fly: boolean) => {
      frame([{ x: -plan.half.x, z: -plan.half.z }, { x: plan.half.x, z: plan.half.z }], -0.6, fly);
      if (flight == null) controls.maxDistance = cam.position.distanceTo(controls.target) * 1.35;
    };
    controls.minDistance = 9;
    cam.far = Math.max(plan.half.x, plan.half.z) * 16;
    overview(false);
    controls.maxDistance = cam.position.distanceTo(controls.target) * 1.35;
    stage.onResize = () => {
      if (day) scene.focus(day, false);
      else overview(false);
      dress();
    };

    stage.tick((dt) => {
      let busy = false;
      let moved = false;
      for (const b of built) {
        if (b.grow < 1) {
          b.grow = Math.min(1, b.grow + dt * 1.7);
          busy = true;
        } else if (Math.abs(b.size - b.goal) < 0.002) continue;
        b.size = damp(b.size, b.goal, 11, dt);
        write(b);
        moved = busy = true;
      }
      if (moved) for (const im of batches) im.instanceMatrix.needsUpdate = true;
      if (flight) {
        const k = 1 - Math.exp(-5.5 * dt);
        cam.position.lerp(flight.to, k);
        controls.target.lerp(flight.look, k);
        cam.lookAt(controls.target);
        if (cam.position.distanceTo(flight.to) < 0.05) flight = null;
        busy = true;
      } else if (steer > 0) {
        controls.update();
        if (steer < 1) steer -= dt;
        busy = true;
      }
      if (walk) {
        walk.at += dt * 2.6;
        const i = Math.min(walk.path.length - 2, Math.floor(walk.at / 0.21));
        const a = walk.path[i], b = walk.path[i + 1];
        walker.position.copy(a).setY(0.05 + Math.abs(Math.sin(walk.at * 5)) * 0.12);
        walker.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
        if (i >= walk.path.length - 2) walk = null;
        else busy = true;
      }
      return busy;
    });

    const clearGroup = (g: Group) => {
      for (const o of [...g.children]) {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          (o.material as Material).dispose();
        }
        g.remove(o);
      }
    };

    const scene: CityScene = {
      show(next) {
        content = next;
        clearGroup(routes);
        clearGroup(pins);
        paths.clear();
        content.routes.forEach((r, k) => {
          const pts = content.stops.filter((s) => s.dayId === r.dayId && s.planId === r.id).flatMap((s) => {
            const b = plotAt(s.id);
            return b ? [new Vector3(b.plot.x, 0, b.plot.z + 0.55)] : [];
          });
          const path = pts.slice(1).flatMap((p, i) => (p.distanceTo(pts[i]) < 0.1 ? [] : hop(pts[i], p, 0.07 + (k % 3) * 0.05)));
          if (path.length < 2) return;
          if (!r.dashed && r.dayId) paths.set(r.dayId, path);
          const edge = new Mesh(strip(path, 0.42, 0.03 + k * 0.0012), new MeshBasicMaterial({ color: "#ffffff" }));
          const line = new Mesh(strip(path, 0.27, 0.0306 + k * 0.0012, r.dashed), new MeshBasicMaterial({ color: new Color(r.colour) }));
          routes.add(edge, line);
        });
        const rows = new Map<number, number>();
        const add = (b: Built, id: string, glyph: string, colour: string, dayId?: string) => {
          const i = built.indexOf(b);
          const row = rows.get(i) ?? 0;
          rows.set(i, row + 1);
          const s = new Sprite(pinMaterial(glyph, colour));
          s.userData = { id, dayId, row };
          s.center.set(0.5 - (row % 3) * 0.62, 0);
          b.top.getWorldPosition(s.position);
          s.position.y = b.tall * 1.12 + 0.15;
          pins.add(s);
        };
        for (const p of content.stops) {
          const b = plotAt(p.id);
          if (b) add(b, p.id, p.glyph, p.colour, p.dayId);
        }
        dress();
      },
      focus(dayId, fly = true) {
        day = dayId && content.stops.some((s) => s.dayId === dayId) ? dayId : null;
        walker.visible = false;
        walk = null;
        if (!day) overview(fly);
        else {
          const at = content.stops.filter((s) => s.dayId === day).flatMap((s) => plotAt(s.id)?.plot ?? []);
          frame(at, 2.2, fly);
          const path = paths.get(day);
          if (path && fly && !stage.reduced) {
            walk = { path, at: 0 };
            walker.visible = true;
          }
        }
        dress();
      },
      highlight(id, selected) {
        if (hot === id && chosen === selected) return;
        hot = id;
        chosen = selected;
        dress();
      },
      zoom(by) {
        const to = cam.position.clone().sub(controls.target).multiplyScalar(by).clampLength(controls.minDistance, controls.maxDistance).add(controls.target);
        flight = { to, look: controls.target.clone() };
        stage.wake();
      },
      at(ev) {
        const i = stage.hit(ev, [targets])[0]?.instanceId;
        if (i == null || !built[i]) return null;
        const here = plan.plots[i].stops.filter((id) => content.stops.some((s) => s.id === id));
        return here.find((id) => content.stops.some((s) => s.id === id && s.dayId === day)) ?? here[0] ?? null;
      },
      roof: (id) => plotAt(id)?.top ?? null,
    };
    return {
      scene,
      dispose() {
        controls.dispose();
        clearGroup(routes);
        for (const im of [...still, ...batches, targets]) im.dispose();
        targets.geometry.dispose();
        floor.traverse((o) => o instanceof Mesh && (o.geometry.dispose(), (o.material as Material).dispose()));
        for (const m of pinPictures.values()) {
          m.map?.dispose();
          m.dispose();
        }
        pinPictures.clear();
      },
    };
  };
}
