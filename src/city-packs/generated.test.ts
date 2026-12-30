import { execFileSync } from "node:child_process";
import { expect, it } from "vitest";

it("generated.ts matches the data folders (npm run citypacks:index)", () => {
  expect(() => execFileSync("node", ["scripts/citypack/index.mjs", "--check"], { stdio: "pipe" })).not.toThrow();
});
