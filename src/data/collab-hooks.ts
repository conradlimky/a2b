"use client";
/** Collaboration hooks: people and roles, invites, comments, activity, share links. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Comment, Role, TripBundle } from "@/domain/types";
import { keys, useTripMutation } from "./hooks";
import { repository } from "./index";

export const collabKeys = {
  activity: (tripId: string) => ["activity", tripId] as const,
  shared: (token: string) => ["shared", token] as const,
  invite: (token: string) => ["invite", token] as const,
};

/** Refetch the trip (and its activity) after a members write. */
function useMembersMutation<V>(tripId: string, fn: (v: V) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: () => {
      qc.invalidateQueries({ queryKey: keys.trip(tripId) });
      qc.invalidateQueries({ queryKey: keys.trips });
      qc.invalidateQueries({ queryKey: collabKeys.activity(tripId) });
    },
  });
}

export const useSetRole = (tripId: string) =>
  useMembersMutation(tripId, (v: { memberId: string; role: Exclude<Role, "owner"> }) => repository().setMemberRole(tripId, v.memberId, v.role));
export const useTransferOwnership = (tripId: string) =>
  useMembersMutation(tripId, (memberId: string) => repository().transferOwnership(tripId, memberId));
export const useLeaveTrip = (tripId: string) => useMembersMutation(tripId, () => repository().leaveTrip(tripId));
export const useSharing = (tripId: string) => useMembersMutation(tripId, (on: boolean) => repository().setSharing(tripId, on));

export function useInvitePreview(token: string) {
  return useQuery({ queryKey: collabKeys.invite(token), queryFn: () => repository().invitePreview(token), retry: false });
}

export function useAcceptInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (token: string) => repository().acceptInvite(token),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.trips }),
  });
}

export function useSharedTrip(token: string) {
  return useQuery({ queryKey: collabKeys.shared(token), queryFn: () => repository().getSharedTrip(token), retry: false });
}

export function useActivity(tripId: string) {
  return useQuery({ queryKey: collabKeys.activity(tripId), queryFn: () => repository().listActivity(tripId, 60) });
}

export function useAddComment(tripId: string) {
  return useTripMutation<Comment>(
    tripId,
    (c) => repository().addComment(c),
    (b: TripBundle, c) => ({ ...b, comments: [...b.comments, c] }),
  );
}

export function useUpdateComment(tripId: string) {
  return useTripMutation<Pick<Comment, "id" | "body" | "mentions">>(
    tripId,
    ({ id, ...patch }) => repository().updateComment(tripId, id, patch),
    (b, v) => ({ ...b, comments: b.comments.map((c) => (c.id === v.id ? { ...c, ...v } : c)) }),
  );
}

export function useDeleteComment(tripId: string) {
  return useTripMutation<string>(
    tripId,
    (id) => repository().deleteComment(tripId, id),
    (b, id) => ({ ...b, comments: b.comments.filter((c) => c.id !== id) }),
  );
}
