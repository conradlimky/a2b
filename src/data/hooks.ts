"use client";
import { useQuery } from "@tanstack/react-query";
import { repository } from ".";

export const tripKeys = {
  all: ["trips"] as const,
  one: (id: string) => ["trips", id] as const,
};

export const useTrips = () => useQuery({ queryKey: tripKeys.all, queryFn: () => repository().listTrips() });

export const useTrip = (id: string) => useQuery({ queryKey: tripKeys.one(id), queryFn: () => repository().getTrip(id) });
