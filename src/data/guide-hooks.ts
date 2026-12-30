"use client";
/** Guides: the public list, one guide, the trip's own guide, publish and unpublish. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { builtInGuide } from "@/city-packs/itineraries";
import { copyGuideInto, type Guide } from "@/domain/guides";
import type { NewTripInput } from "@/domain/trip-ops";
import { bySortKey } from "@/lib/order";
import { CITIES } from "@/lib/cities";
import { auth, repository } from "./index";

export const guideKeys = {
  all: ["guides"] as const,
  one: (slug: string) => ["guides", slug] as const,
  trip: (tripId: string) => ["trips", tripId, "guide"] as const,
};

export const useGuides = () => useQuery({ queryKey: guideKeys.all, queryFn: () => repository().listGuides() });
/** A city pack's own plan (D126) or, for any other slug, a published guide. */
export const useGuide = (slug: string) =>
  useQuery({ queryKey: guideKeys.one(slug), queryFn: async () => (await builtInGuide(slug)) ?? repository().getGuide(slug), retry: false });
export const useTripGuide = (tripId: string) => useQuery({ queryKey: guideKeys.trip(tripId), queryFn: () => repository().guideForTrip(tripId) });

export function usePublishGuide(tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (summary: string) => repository().publishGuide(tripId, summary),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: guideKeys.trip(tripId) }), qc.invalidateQueries({ queryKey: guideKeys.all })]),
  });
}

export function useUnpublishGuide(tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => repository().unpublishGuide(tripId),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: guideKeys.trip(tripId) }), qc.invalidateQueries({ queryKey: guideKeys.all })]),
  });
}

/** A guide's plans, stops and day titles put onto a trip from its first day; the stops go in one request. */
export async function addGuideTo(tripId: string, g: Guide) {
  const repo = repository();
  const b = await repo.getTrip(tripId);
  if (!b) throw new Error("The new trip didn't open.");
  const ops = copyGuideInto(b, g, () => crypto.randomUUID());
  for (const p of ops.plans) await repo.addPlan(p);
  await repo.addItems(ops.items);
  const days = bySortKey(b.days);
  for (const [k, d] of g.content.days.entries()) if (d.title && days[k] && !days[k].title) await repo.updateDay(tripId, days[k].id, { title: d.title });
}

/**
 * A new trip, started from one of its city's own plans when `plan` names one (a built-in slug).
 * The trip is kept when the plan couldn't be put in: `failed` says why.
 */
export function useCreateTripWith() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ input, plan }: { input: NewTripInput; plan: string | null }): Promise<{ id: string; failed: string | null }> => {
      const id = await repository().createTrip(input);
      if (!plan) return { id, failed: null };
      try {
        const g = await builtInGuide(plan);
        if (!g) throw new Error("That plan couldn't be loaded.");
        await addGuideTo(id, g);
        return { id, failed: null };
      } catch (e) {
        return { id, failed: e instanceof Error ? e.message : String(e) };
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["trips"] }),
  });
}

/** "Use this guide": a new undated trip with the guide's days, plans and stops; returns its id. */
export function useCopyGuide() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (g: Guide) => {
      const repo = repository();
      const u = await auth().getUser();
      if (!u) throw new Error("Sign in to use a guide.");
      const city = CITIES.find((c) => c.cityPack && c.cityPack === g.content.cityPack);
      const centre = g.content.center ?? (city ? { lat: city.lat, lng: city.lng } : null);
      const id = await repo.createTrip({
        title: g.title,
        destinations: [{ ...city, name: g.destinationLabel || city?.name || g.title, timezone: g.content.timezone, ...(centre ?? {}) }],
        startDate: null,
        endDate: null,
        numDays: Math.max(1, g.content.days.length),
        homeCurrency: (await repo.getProfile())?.homeCurrency ?? null,
        owner: { userId: u.id, displayName: u.name },
        invites: [],
      });
      await addGuideTo(id, g);
      return id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["trips"] }),
  });
}
