import { describe, expect, it } from "vitest";
import { logEntries } from "@/domain/trip-log";
import { warningsFor } from "@/domain/warnings";
import { largeTrip } from "@/seed/large";
import { mapContent } from "@/features/map/features";
import { deriveTrip } from "./derive";

const time = (f: () => void, runs = 5) => {
  f(); // warm up
  // the fastest run: other programs on the machine only ever add time
  return Math.min(...Array.from({ length: runs }, () => {
    const t0 = performance.now();
    f();
    return performance.now() - t0;
  }));
};

// M12: 14 days, 300 stops (150 on Plan A, 150 on Plan B), 300 pins. A drag re-derives the trip
// on every drop and the map on every hover, so both must fit easily inside a frame budget.
describe("large trip performance", () => {
  const b = largeTrip();

  it("has the shape the plan asks for", () => {
    expect(b.days).toHaveLength(14);
    expect(b.items).toHaveLength(300);
    expect(mapContent(deriveTrip(b)).stops).toHaveLength(300);
  });

  it("derives the view, the map, warnings and the log quickly", () => {
    const view = deriveTrip(b);
    const derive = time(() => deriveTrip(b));
    const map = time(() => mapContent(view));
    const warn = time(() => {
      for (const d of view.days)
        for (const p of d.plans) warningsFor({ items: p.items, date: d.date, travel: new Map(), sunset: 1080, rush: [], lastTransit: 1440 });
    });
    const log = time(() => logEntries(b));
    console.log(`large trip: derive ${derive.toFixed(1)} ms, map ${map.toFixed(1)} ms, warnings ${warn.toFixed(1)} ms, log ${log.toFixed(1)} ms`);
    // generous ceilings (CI machines are slower); a frame is 16.7 ms
    expect(derive).toBeLessThan(40);
    expect(map).toBeLessThan(16);
    expect(warn).toBeLessThan(16);
    expect(log).toBeLessThan(40);
  });
});
