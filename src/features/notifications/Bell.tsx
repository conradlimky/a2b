"use client";
/** The bell on the sky band: unread count, the latest 50, mark read, a link to the settings. */
import { Bell as BellIcon, CalendarClock, AtSign, MessageSquare, Mail, UserPlus } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useSession } from "@/data/hooks";
import { useMarkRead, useNotifications } from "@/data/notification-hooks";
import type { AppNotification, NotificationKind } from "@/domain/notifications";
import { ago } from "@/features/overview/Activity";
import { cn } from "@/lib/utils";
import { useNotificationText } from "./text";

const ICON: Record<NotificationKind, typeof BellIcon> = {
  mention: AtSign,
  comment: MessageSquare,
  joined: UserPlus,
  email_booking: Mail,
  trip_soon: CalendarClock,
};

export function NotificationBell() {
  const t = useTranslations("notifications");
  const s = useSession();
  const signedIn = s.status === "ready" && !!s.user;
  const { data = [] } = useNotifications(signedIn);
  const mark = useMarkRead();
  const text = useNotificationText();
  const [open, setOpen] = useState(false);
  if (!signedIn) return null;
  const unread = data.filter((n) => !n.readAt).length;
  const go = (n: AppNotification) => {
    if (!n.readAt) mark.mutate([n.id]);
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={unread ? t("bellUnread", { n: unread }) : t("bell")}
        data-bell={unread}
        className="relative grid size-10 place-items-center rounded-full text-white outline-none hover:bg-white/15 focus-visible:ring-3 focus-visible:ring-white/60"
      >
        <BellIcon aria-hidden className="size-5" />
        {unread > 0 && (
          <span aria-hidden className="num absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-warn px-1 text-[11px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,380px)] p-0" data-notifications>
        <div className="flex items-center justify-between border-b border-line px-3 py-2">
          <h2 className="font-bold">{t("title")}</h2>
          {unread > 0 && (
            <button type="button" onClick={() => mark.mutate("all")} className="min-h-9 rounded px-2 text-[13px] font-semibold text-action hover:bg-sunk">
              {t("markAll")}
            </button>
          )}
        </div>
        {data.length === 0 ? (
          <p className="p-4 text-[14px] text-mute">{t("empty")}</p>
        ) : (
          <ul className="max-h-[60dvh] overflow-y-auto">
            {data.map((n) => {
              const { title, detail } = text(n);
              const Icon = ICON[n.kind];
              return (
                <li key={n.id} data-notification={n.kind} data-unread={!n.readAt || undefined}>
                  <Link
                    href={n.tripId ? `/trips/${n.tripId}` : "/trips"}
                    onClick={() => go(n)}
                    className={cn("flex gap-2.5 border-b border-line px-3 py-2.5 hover:bg-sunk", !n.readAt && "bg-action/5")}
                  >
                    <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", n.readAt ? "text-mute" : "text-action")} />
                    <span className="grid min-w-0 gap-0.5">
                      <span className={cn("text-[14px]", !n.readAt && "font-semibold")}>{title}</span>
                      {detail && <span className="line-clamp-2 text-[13px] text-mute">{detail}</span>}
                      <span className="text-[12px] text-mute">{ago(n.createdAt)}{!n.readAt && <span className="sr-only">, {t("unread")}</span>}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <Link href="/settings#notifications" onClick={() => setOpen(false)} className="block px-3 py-2 text-[13px] font-semibold text-action hover:underline">
          {t("settingsLink")}
        </Link>
      </PopoverContent>
    </Popover>
  );
}
