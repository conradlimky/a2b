/**
 * The scheduled run (M10): make due "Trip starts tomorrow" notifications, then email every
 * notification not yet emailed to people who want that kind by email. Storage is injected.
 */
import { readPrefs, wants, type AppNotification } from "@/domain/notifications";
import { notificationText, type T } from "@/features/notifications/notification-text";
import type { EmailSender } from "@/providers/email";

export interface PendingEmail extends Pick<AppNotification, "id" | "kind" | "payload" | "tripId"> {
  email: string;
  prefs: unknown;
}

export interface DigestStore {
  /** create due trip_soon rows; returns how many people were due */
  makeDue(now: Date): Promise<number>;
  /** not yet emailed, newest first, recent only */
  pending(): Promise<PendingEmail[]>;
  markEmailed(ids: string[]): Promise<void>;
}

export interface DigestResult {
  due: number;
  sent: number;
  skipped: number;
}

/** One email per person with everything new for them. Skipped kinds are marked too, so they are never re-checked. */
export async function runDigest(store: DigestStore, sender: EmailSender, t: T, appUrl: string, now = new Date()): Promise<DigestResult> {
  const due = await store.makeDue(now);
  const rows = await store.pending();
  const byPerson = new Map<string, PendingEmail[]>();
  for (const r of rows) {
    if (!wants(readPrefs(r.prefs), r.kind, "email") || !r.email) continue;
    byPerson.set(r.email, [...(byPerson.get(r.email) ?? []), r]);
  }
  let sent = 0;
  for (const [to, ns] of byPerson) {
    const lines = ns.map((n) => {
      const { title, detail } = notificationText(n, t);
      return `• ${title}${detail ? `\n  ${detail}` : ""}${n.tripId ? `\n  ${appUrl}/trips/${n.tripId}` : ""}`;
    });
    const soon = ns.find((n) => n.kind === "trip_soon");
    const subject = soon ? notificationText(soon, t).title : t("emailSubject", { n: ns.length });
    await sender.send({ to, subject, text: `${lines.join("\n\n")}\n\n${t("emailFooter", { url: `${appUrl}/settings#notifications` })}\n` });
    sent++;
  }
  await store.markEmailed(rows.map((r) => r.id));
  return { due, sent, skipped: rows.length - [...byPerson.values()].reduce((s, x) => s + x.length, 0) };
}
