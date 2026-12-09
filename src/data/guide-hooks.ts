"use client";
/** Guides: the public list, one guide, the trip's own guide, publish and unpublish. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { copyGuideInto, type Guide } from "@/domain/guides";
import { CITIES } from "@/lib/cities";
import { auth, repository } from "./index";

export const guideKeys = {
  all: ["guides"] as const,
  one: (slug: string) => ["guides", slug] as const,
  trip: (tripId: string) => ["trips", tripId, "guide"] as const,
};

export const useGuides = () => useQuery({ queryKey: guideKeys.all, queryFn: () => repository().listGuides() });
export const useGuide = (slug: string) => useQuery({ queryKey: guideKeys.one(slug), queryFn: () => repository().getGuide(slug), retry: false });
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
      const b = await repo.getTrip(id);
      if (!b) throw new Error("The new trip didn't open.");
      const ops = copyGuideInto(b, g, () => crypto.randomUUID());
      for (const p of ops.plans) await repo.addPlan(p);
      for (const i of ops.items) await repo.addItem(i);
      return id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["trips"] }),
  });
}
