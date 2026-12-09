import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { debounce, SEARCH_DEBOUNCE_MS } from "./debounce";

describe("search debounce", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("fires at most one request per 250 ms pause while typing fast", () => {
    const search = vi.fn();
    const typed = debounce(search, SEARCH_DEBOUNCE_MS);
    for (const q of ["C", "Ca", "Caf", "Cafe", "Cafe ", "Cafe O", "Cafe On"]) {
      typed(q);
      vi.advanceTimersByTime(80); // a fast typist: 80 ms between keys
    }
    expect(search).not.toHaveBeenCalled();
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    expect(search).toHaveBeenCalledTimes(1);
    expect(search).toHaveBeenLastCalledWith("Cafe On");
    typed("Cafe Oni");
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 1);
    expect(search).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(search).toHaveBeenCalledTimes(2);
  });

  it("cancel drops the pending call; flush runs it now", () => {
    const search = vi.fn();
    const typed = debounce(search, SEARCH_DEBOUNCE_MS);
    typed("a");
    typed.cancel();
    vi.advanceTimersByTime(1000);
    expect(search).not.toHaveBeenCalled();
    typed("b");
    typed.flush();
    expect(search).toHaveBeenCalledWith("b");
  });
});
