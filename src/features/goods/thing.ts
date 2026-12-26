/** A list item as a 3D thing: the model its name suggests, in its colour, stacked up to four high. */
import { Box3, Group } from "three";
import { make, type Parts } from "@/three/models";
import { goodFor, tintFor } from "./goods";

export interface Item3D {
  id: string;
  text: string;
  qty: number;
}
/** same key = same looks */
export const looks = (t: Item3D) => `${goodFor(t.text)}|${t.text}|${Math.min(t.qty, 4)}`;

const bounds = new WeakMap<Parts, Map<string, Box3>>();

export function makeThing(goods: Parts, t: Item3D): { o: Group; wide: number; high: number } {
  const name = goodFor(t.text);
  const known = bounds.get(goods) ?? new Map<string, Box3>();
  bounds.set(goods, known);
  const b = known.get(name) ?? new Box3().setFromObject(goods.get(name)!);
  known.set(name, b);
  const o = new Group();
  const many = Math.min(t.qty, 4);
  const tall = b.max.y - b.min.y;
  for (let i = 0; i < many; i++) {
    const m = make(goods, name, { tint: tintFor(t.text) });
    m.position.set(-(b.min.x + b.max.x) / 2 + (i % 2) * 0.05, -b.min.y + i * tall * 0.92, -(b.min.z + b.max.z) / 2 - (i % 2) * 0.04);
    o.add(m);
  }
  o.traverse((x) => (x.userData.thing = t.id));
  return { o, wide: Math.max(b.max.x - b.min.x, b.max.z - b.min.z), high: tall * (1 + 0.92 * (many - 1)) };
}
