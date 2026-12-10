"use client";
/** Settings → Notifications: a table of kinds × (in A2B, email, push); each box saves on change. Then this device's push switch. */
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useUpdateProfile } from "@/data/hooks";
import type { Profile } from "@/data/types";
import { CHANNELS, NOTIFICATION_KINDS, type Channel, type NotificationKind } from "@/domain/notifications";
import { PushDevice } from "./PushDevice";

export function NotificationSettings({ profile }: { profile: Profile }) {
  const t = useTranslations("notifications.settings");
  const tc = useTranslations("common");
  const save = useUpdateProfile();
  const prefs = profile.notificationPrefs;
  const set = (kind: NotificationKind, ch: Channel, on: boolean) =>
    save.mutate(
      { notificationPrefs: { ...prefs, [kind]: { ...prefs[kind], [ch]: on } } },
      { onError: (e) => toast.error(tc("error", { message: e.message })) },
    );
  return (
    <div className="grid gap-3">
      <p className="text-[14px] text-mute">{t("intro")}</p>
      <table className="w-full text-left text-[14px]" data-notification-prefs>
        <thead>
          <tr className="border-b border-line text-[12.5px] text-mute">
            <th className="py-2 font-semibold">{t("kind")}</th>
            {CHANNELS.map((c) => (
              <th key={c} className="w-20 py-2 text-center font-semibold">{t(c)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {NOTIFICATION_KINDS.map((k) => (
            <tr key={k} className="border-b border-line">
              <th scope="row" className="py-1 font-normal">{t(`labels.${k}`)}</th>
              {CHANNELS.map((c) => (
                <td key={c} className="text-center">
                  <label className="inline-grid size-11 cursor-pointer place-items-center">
                    <input
                      key={String(prefs[k][c])}
                      type="checkbox"
                      defaultChecked={prefs[k][c]}
                      aria-label={t("toggle", { kind: t(`labels.${k}`), channel: t(c) })}
                      onChange={(e) => set(k, c, e.target.checked)}
                      className="size-4 accent-[var(--action)]"
                    />
                  </label>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-[13px] text-mute">{t("emailNote")}</p>
      <PushDevice />
    </div>
  );
}
