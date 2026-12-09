"use client";
/** Notifications: the list (refreshed every minute and on focus) and marking them read (optimistic). */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AppNotification } from "@/domain/notifications";
import { repository } from "./index";

export const notificationsKey = ["notifications"] as const;

export const useNotifications = (enabled = true) =>
  useQuery({
    queryKey: notificationsKey,
    queryFn: () => repository().listNotifications(),
    enabled,
    refetchInterval: 60_000,
  });

export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[] | "all") => repository().markNotificationsRead(ids),
    onMutate: async (ids) => {
      await qc.cancelQueries({ queryKey: notificationsKey });
      const before = qc.getQueryData<AppNotification[]>(notificationsKey);
      const at = new Date().toISOString();
      qc.setQueryData<AppNotification[]>(notificationsKey, (xs) =>
        xs?.map((n) => (!n.readAt && (ids === "all" || ids.includes(n.id)) ? { ...n, readAt: at } : n)),
      );
      return { before };
    },
    onError: (_e, _ids, ctx) => qc.setQueryData(notificationsKey, ctx?.before),
  });
}
