import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";

const has = (path: string) => path.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), en) !== undefined;

describe("messages", () => {
  it("has every text the code asks for by a fixed key", () => {
    const missing: string[] = [];
    let checked = 0;
    for (const f of readdirSync("src", { recursive: true, encoding: "utf8" })) {
      if (!/\.tsx?$/.test(f) || /\.test\./.test(f)) continue;
      const code = readFileSync(`src/${f}`, "utf8");
      // `const t = useTranslations("ns")` names t until the next declaration of t
      const spaces = new Map<string, string>();
      for (const m of code.matchAll(/const (\w+) = useTranslations\((?:"([\w.]+)")?\)|\b(\w+)(?:\.(?:rich|markup|has))?\(\s*"([\w.]*\w)"/g)) {
        if (m[1]) spaces.set(m[1], m[2] ? `${m[2]}.` : "");
        else if (m[3] === "serverT" || spaces.has(m[3])) {
          checked++;
          const key = (spaces.get(m[3]) ?? "") + m[4];
          if (!has(key)) missing.push(`${f}: ${key}`);
        }
      }
    }
    expect(checked).toBeGreaterThan(500);
    expect(missing).toEqual([]);
  });
});
