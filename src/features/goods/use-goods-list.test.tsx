// @vitest-environment jsdom
/** Two quick edits before the page redraws: the second starts from the first, not from what's on screen. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { beforeEach, expect, it } from "vitest";
import { backend } from "@/data";
import { keys, useTrip } from "@/data/hooks";
import { setFixtureState } from "@/data/fixture/store";
import { packingLists } from "@/domain/packing";
import type { TripBundle } from "@/domain/types";
import { usePacking } from "@/features/packing/use-packing";
import { LOCALE, messages } from "@/i18n";
import { bySortKey } from "@/lib/order";
import { JAPAN_TRIP_ID, SEOUL_TRIP_ID } from "@/seed";

beforeEach(() => {
  localStorage.clear();
  setFixtureState(null);
});

async function packing(email: string, tripId: string) {
  await backend().auth.signInWithPassword(email, "");
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const first = (await backend().repo.getTrip(tripId))!;
  const { result } = renderHook(() => usePacking(useTrip(tripId).data ?? first), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <NextIntlClientProvider locale={LOCALE} messages={messages} timeZone="UTC">
        <QueryClientProvider client={qc}>{children}</QueryClientProvider>
      </NextIntlClientProvider>
    ),
  });
  await waitFor(() => expect(qc.getQueryData(keys.trip(tripId))).toBeTruthy());
  const saved = async () => packingLists((await backend().repo.getTrip(tripId)) as TripBundle);
  return { result, saved };
}

it("the first two things on a new list land on one list, in order", async () => {
  const { result, saved } = await packing("you@a2b.test", SEOUL_TRIP_ID);
  expect(await saved()).toEqual([]);
  await act(async () => void (await Promise.all([result.current.add("Socks", null), result.current.add("Shirt", null)])));
  await waitFor(async () => expect((await saved())[0]?.items).toHaveLength(2));
  const lists = await saved();
  expect(lists).toHaveLength(1);
  expect(new Set(lists[0]!.items.map((i) => i.sortKey)).size).toBe(2);
});

it("a moved thing lands between its new neighbours, and stays put next to hidden ones", async () => {
  const { result, saved } = await packing("you@a2b.test", SEOUL_TRIP_ID);
  for (const x of ["A", "B", "C", "D"]) await act(async () => void (await result.current.add(x, null)));
  await waitFor(() => expect(result.current.items).toHaveLength(4));
  const id = (x: string) => result.current.items.find((i) => i.text === x)!.id;
  const order = async () => bySortKey((await saved())[0]!.items).map((i) => i.text).join("");
  act(() => result.current.move(id("D"), null, id("A")));
  await waitFor(async () => expect(await order()).toBe("DABC"));
  await waitFor(() => expect(result.current.items[0]!.text).toBe("D"));
  // B isn't on screen: dropped after A, D goes right behind it
  act(() => result.current.move(id("D"), id("A"), id("C")));
  await waitFor(async () => expect(await order()).toBe("ADBC"));
});

it("naming two compartments keeps both names", async () => {
  const { result, saved } = await packing("maya@a2b.test", JAPAN_TRIP_ID);
  // both from the same drawing of the page, the second once the first is in the cache
  const { rename } = result.current;
  await act(async () => {
    rename("A", "Tops");
    await Promise.resolve();
    await new Promise((r) => setTimeout(r));
    rename("B", "Knits");
  });
  await waitFor(async () => expect((await saved())[0]?.slotNames).toEqual({ A: "Tops", B: "Knits" }));
});
