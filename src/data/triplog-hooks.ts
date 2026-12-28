"use client";
/** Trip Log writes: bookings (optimistic, with their itinerary entries) and attachments. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { applyBooking, syncBookingItems, withoutBooking, type BookingSync } from "@/domain/reservations";
import type { Attachment, Reservation, TripBundle } from "@/domain/types";
import { currentUid, keys, useTripMutation } from "./hooks";
import { dropFile, keepFile, keptFile, keptFileIds } from "./offline";
import { repository } from "./index";

export function useSaveReservation(tripId: string) {
  const qc = useQueryClient();
  const m = useTripMutation<{ r: Reservation; sync: BookingSync }>(
    tripId,
    (v) => repository().saveReservation(v.r, v.sync),
    (b, v) => applyBooking(b, v.r, v.sync),
    (v, b) => ({ key: b.reservations.some((x) => x.id === v.r.id) ? "bookingEdit" : "bookingAdd", values: { title: v.r.title } }),
  );
  return {
    ...m,
    /** `onItinerary` keeps check-in/out (departure/arrival…) entries on the trip's days */
    save(r: Reservation, onItinerary: boolean, opts?: Parameters<typeof m.mutate>[1]) {
      const b = qc.getQueryData<TripBundle>(keys.trip(tripId));
      if (!b) return;
      m.mutate({ r, sync: syncBookingItems(b, r, () => crypto.randomUUID(), onItinerary) }, opts);
    },
  };
}

export function useDeleteReservation(tripId: string) {
  return useTripMutation<string>(
    tripId,
    (id) => repository().deleteReservation(tripId, id),
    withoutBooking,
    (id, b) => ({ key: "bookingDelete", values: { title: b.reservations.find((r) => r.id === id)?.title ?? "" }, toast: true }),
  );
}

export function useAddAttachment(tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { owner: { reservationId?: string; itemId?: string }; file: File }) =>
      repository().addAttachment(tripId, v.owner, v.file),
    onSuccess: (a: Attachment) =>
      qc.setQueryData<TripBundle>(keys.trip(tripId), (b) =>
        b && !b.attachments.some((x) => x.id === a.id) ? { ...b, attachments: [...b.attachments, a] } : b,
      ),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.trip(tripId) }),
  });
}

export function useRenameAttachment(tripId: string) {
  return useTripMutation<{ id: string; name: string }>(
    tripId,
    (v) => repository().renameAttachment(tripId, v.id, v.name),
    (b, v) => ({ ...b, attachments: b.attachments.map((a) => (a.id === v.id ? { ...a, name: v.name } : a)) }),
  );
}

export function useDeleteAttachment(tripId: string) {
  return useTripMutation<string>(
    tripId,
    (id) => repository().deleteAttachment(tripId, id),
    (b, id) => ({ ...b, attachments: b.attachments.filter((a) => a.id !== id) }),
  );
}

/** Opens a file in a new tab: the copy kept on this device, else through a short-lived link. */
export async function openAttachment(a: Attachment) {
  // open the tab synchronously (popup blockers), then point it at the file
  const w = window.open("", "_blank");
  try {
    const kept = await keptFile(a.id);
    const url = kept ? URL.createObjectURL(kept.blob) : await repository().attachmentUrl(a);
    if (kept) {
      if (w) w.location.href = url;
      else window.open(url, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } else if (url.startsWith("data:")) {
      // browsers block top-level data: URLs; hand the bytes over as a blob instead
      const blob = await (await fetch(url)).blob();
      const href = URL.createObjectURL(blob);
      if (w) w.location.href = href;
      else window.open(href, "_blank");
      setTimeout(() => URL.revokeObjectURL(href), 60_000);
    } else if (w) w.location.href = url;
    else window.open(url, "_blank", "noopener");
  } catch (e) {
    w?.close();
    throw e;
  }
}

/** Files of a trip kept on this device, and the switch to keep or drop one. */
export function useKeptFiles(tripId: string) {
  const qc = useQueryClient();
  const uid = currentUid();
  const key = ["offline", "files", uid, tripId];
  const { data } = useQuery({ queryKey: key, queryFn: () => (uid ? keptFileIds(uid, tripId) : new Set<string>()) });
  const toggle = useMutation({
    mutationFn: async (a: Attachment) => {
      if (!uid) return;
      if (data?.has(a.id)) return dropFile(a.id);
      const blob = await (await fetch(await repository().attachmentUrl(a))).blob();
      await keepFile({ id: a.id, uid, tripId, blob, name: a.name, mime: a.mime });
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
  return { kept: data ?? new Set<string>(), toggle };
}
