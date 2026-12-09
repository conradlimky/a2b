/** A notification's headline and detail line, from its kind and payload (pure: the bell and the digest email). */
import type { AppNotification } from "@/domain/notifications";
import { fmtDay } from "@/lib/format";

export type T = (key: string, values?: Record<string, string | number>) => string;

export function notificationText(n: Pick<AppNotification, "kind" | "payload">, t: T): { title: string; detail: string } {
  const p = n.payload;
  const s = (k: string) => (p[k] == null ? "" : String(p[k]));
  const where = s("stop") || (p.day != null ? t("dayN", { n: Number(p.day) }) : "");
  switch (n.kind) {
    case "mention":
    case "comment":
      return {
        title: t(n.kind, { actor: s("actor") || t("someone"), trip: s("trip") }),
        detail: [where, s("body") && `“${s("body")}”`].filter(Boolean).join(": "),
      };
    case "joined":
      return { title: t("joined", { actor: s("actor") || t("someone"), trip: s("trip") }), detail: "" };
    case "email_booking":
      return {
        title: t("email_booking", { booking: s("booking"), trip: s("trip") }),
        detail: t("emailBookingDetail"),
      };
    case "trip_soon": {
      const parts = [
        s("date") ? fmtDay(s("date")) : "",
        t("stops", { n: Number(p.stops ?? 0) }),
        s("first") && (s("firstAt") ? t("firstAt", { name: s("first"), at: s("firstAt") }) : t("first", { name: s("first") })),
        s("booking") && t("booking", { name: s("booking") }),
      ];
      return { title: t("trip_soon", { trip: s("trip") }), detail: parts.filter(Boolean).join(" · ") };
    }
  }
}
