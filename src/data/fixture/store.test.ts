// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { load, onFixtureChange, save, STORE_KEY } from "./store";

it("reads again when another tab's save lands after its message did", () => {
  save(load());
  const heard = vi.fn(() => load().trips.length);
  const off = onFixtureChange(heard);
  const raw = JSON.stringify({ ...load(), trips: [] });
  localStorage.setItem(STORE_KEY, raw);
  const landed = () => window.dispatchEvent(new StorageEvent("storage", { key: STORE_KEY, newValue: raw }));
  landed();
  expect(heard).toHaveReturnedWith(0);
  landed(); // already read
  expect(heard).toHaveBeenCalledTimes(1);
  off();
});
