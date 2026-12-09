"use client";
/**
 * Joins the trip's live channel while the planner is open: others' changes refetch the trip
 * (debounced, and after our own writes settle), and presence says what each person has open.
 */
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { collabKeys } from "@/data/collab-hooks";
import { keys } from "@/data/hooks";
import { realtime } from "@/data";
import { useUser } from "@/features/account/RequireAuth";
import { usePlannerUi } from "@/features/planner/ui-store";
import { PING, useLive } from "./live-store";

/** Changes arriving together are read back once; the first one starts the clock (a cap, not a reset). */
const BATCH_MS = 60;

export function TripLive({ tripId }: { tripId: string }) {
  const user = useUser();
  const qc = useQueryClient();

  useEffect(() => {
    const ch = realtime().join(tripId, { userId: user.id, name: user.name });
    useLive.getState().set({ channel: ch, peers: [] });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refetch = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = undefined;
        // a refetch mid-write would flash the old value; try again once our writes settle
        if (qc.isMutating() > 0) return refetch();
        qc.invalidateQueries({ queryKey: keys.trip(tripId) });
        qc.invalidateQueries({ queryKey: collabKeys.activity(tripId) });
      }, BATCH_MS);
    };
    const offChange = ch.onChange(refetch);
    const offPing = ch.on(PING, refetch);
    const offPeers = ch.onPresence((peers) => useLive.getState().set({ peers }));
    const ui = usePlannerUi.getState();
    ch.track({ itemId: ui.detailsId, dayId: ui.focusDayId });
    const offUi = usePlannerUi.subscribe((s, prev) => {
      if (s.detailsId !== prev.detailsId || s.focusDayId !== prev.focusDayId)
        ch.track({ itemId: s.detailsId, dayId: s.focusDayId });
    });
    return () => {
      clearTimeout(timer);
      offChange();
      offPing();
      offPeers();
      offUi();
      ch.close();
      useLive.getState().set({ channel: null, peers: [] });
    };
  }, [tripId, user.id, user.name, qc]);

  return null;
}
