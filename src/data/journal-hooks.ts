"use client";
/** Journal: entries (optimistic), photos (resized before upload), the public link, photo URLs. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Journal, JournalPhoto, PhotoPatch } from "@/domain/journal";
import { repository } from "./index";

export const journalKey = (tripId: string) => ["trips", tripId, "journal"] as const;

export const useJournal = (tripId: string, enabled = true) =>
  useQuery({ queryKey: journalKey(tripId), queryFn: () => repository().getJournal(tripId), enabled });

export const usePublicJournal = (token: string) =>
  useQuery({ queryKey: ["journal", token], queryFn: () => repository().getPublicJournal(token), retry: false });

export const usePhotoUrl = (p: JournalPhoto) =>
  useQuery({ queryKey: ["photo", p.path], queryFn: () => repository().journalPhotoUrl(p), staleTime: 50 * 60_000 });

function useJournalMutation<V, R = void>(tripId: string, run: (v: V) => Promise<R>, apply?: (j: Journal, v: V) => Journal) {
  const qc = useQueryClient();
  const key = journalKey(tripId);
  return useMutation({
    mutationFn: run,
    onMutate: async (v: V) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<Journal>(key);
      if (before && apply) qc.setQueryData(key, apply(before, v));
      return { before };
    },
    onError: (_e, _v, ctx) => ctx?.before && qc.setQueryData(key, ctx.before),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}

export const useSaveEntry = (tripId: string) =>
  useJournalMutation(
    tripId,
    (v: { dayId: string; body: string }) => repository().saveJournalEntry(tripId, v.dayId, v.body),
    (j, v) => ({
      ...j,
      entries: [
        ...j.entries.filter((e) => e.dayId !== v.dayId),
        ...(v.body.trim() ? [{ id: `pending-${v.dayId}`, tripId, dayId: v.dayId, body: v.body, updatedAt: new Date().toISOString() }] : []),
      ],
    }),
  );

export const useAddPhoto = (tripId: string) =>
  useJournalMutation(tripId, (v: { dayId: string; itemId: string | null; image: Blob; size: { width: number; height: number } }) =>
    repository().addJournalPhoto(tripId, v.dayId, v.itemId, v.image, v.size),
  );

export const useDeletePhoto = (tripId: string) =>
  useJournalMutation(tripId, (id: string) => repository().deleteJournalPhoto(tripId, id), (j, id) => ({ ...j, photos: j.photos.filter((p) => p.id !== id) }));

export const useUpdatePhoto = (tripId: string) =>
  useJournalMutation(
    tripId,
    (v: { id: string; patch: PhotoPatch }) => repository().updateJournalPhoto(tripId, v.id, v.patch),
    (j, v) => ({ ...j, photos: j.photos.map((p) => (p.id === v.id ? { ...p, ...v.patch } : p)) }),
  );

export const useJournalSharing = (tripId: string) =>
  useJournalMutation(tripId, (on: boolean) => repository().setJournalSharing(tripId, on));
