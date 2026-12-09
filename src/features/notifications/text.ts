"use client";
import { useTranslations } from "next-intl";
import type { AppNotification } from "@/domain/notifications";
import { notificationText, type T } from "./notification-text";

export function useNotificationText() {
  const t = useTranslations("notifications.kinds");
  return (n: AppNotification) => notificationText(n, t as T);
}
