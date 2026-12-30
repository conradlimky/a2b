/** Each city's landmark file against its pack (D129), read from the GLB's JSON header: no decoder needed. */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Landmark } from "@/city-packs/types";

const MODELS = "public/models/cities";
const DATA = "src/city-packs/data";
const files = existsSync(MODELS) ? readdirSync(MODELS).filter((f) => f.endsWith(".glb")) : [];
const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));

/** the pack's landmarks; `landmarks.json` beside it is where they wait until they are merged in */
function landmarksOf(id: string): Landmark[] {
  const pack = existsSync(`${DATA}/${id}/pack.json`) ? ((json(`${DATA}/${id}/pack.json`).landmarks ?? []) as Landmark[]) : [];
  return pack.length || !existsSync(`${DATA}/${id}/landmarks.json`) ? pack : json(`${DATA}/${id}/landmarks.json`);
}

interface Gltf {
  scenes: { nodes: number[] }[];
  nodes: { name: string; mesh?: number; children?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }[];
  meshes: { primitives: { attributes: { POSITION: number }; material: number }[] }[];
  materials: { name: string }[];
  accessors: { min?: number[]; max?: number[] }[];
}
function header(path: string): { bytes: number; gltf: Gltf } {
  const b = readFileSync(path);
  expect(b.toString("latin1", 0, 4)).toBe("glTF");
  expect(b.toString("latin1", 16, 20)).toBe("JSON");
  return { bytes: b.length, gltf: JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12))) };
}

describe("landmark files", () => {
  it("every pack that names landmarks has its file, or none is drawn", () => {
    for (const id of existsSync(DATA) ? readdirSync(DATA) : []) {
      const parts = landmarksOf(id);
      for (const l of parts) expect(() => new RegExp(l.match, "iu"), `${id}/${l.part}`).not.toThrow();
      expect(new Set(parts.map((l) => l.part)).size, id).toBe(parts.length);
    }
  });

  it.each(files)("%s fits its pack and its plot", (file) => {
    const id = file.replace(/\.glb$/, "");
    const { bytes, gltf } = header(`${MODELS}/${file}`);
    const marks = landmarksOf(id);
    const tops = gltf.scenes[0].nodes.map((n) => gltf.nodes[n]);
    expect(bytes).toBeLessThanOrEqual(200 * 1024);
    expect(tops.length).toBeGreaterThanOrEqual(5);
    expect(tops.length).toBeLessThanOrEqual(8);
    // the app finds a part by its name, and a name that isn't used is weight nobody sees
    expect(tops.map((n) => n.name).sort()).toEqual(marks.map((l) => l.part).sort());
    for (const m of gltf.materials) expect(m.name).toMatch(/^x_(matte|gloss|metal|glow)$/);
    for (const node of tops) {
      const room = marks.find((l) => l.part === node.name)!.room;
      // baked into one mesh standing on the ground, as art/kit.py ships them
      expect(node.mesh, node.name).toBeDefined();
      expect(node.children ?? node.translation ?? node.rotation ?? node.scale, node.name).toBeUndefined();
      for (const p of gltf.meshes[node.mesh!].primitives) {
        const { min, max } = gltf.accessors[p.attributes.POSITION];
        expect(min![1], `${node.name} lowest point`).toBeGreaterThanOrEqual(-0.05);
        expect(max![1], `${node.name} height`).toBeLessThanOrEqual(4.6);
        expect(Math.max(-min![0], max![0], -min![2], max![2]), `${node.name} reach`).toBeLessThanOrEqual(room);
      }
    }
  });
});
