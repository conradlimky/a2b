"use client";
/** Settings → Notifications → "Push on this device" (M21): turn web push on or off for this browser, send a test. */
import { BellRing } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { pushState, sendTestPush, turnPushOff, turnPushOn, type PushState } from "./push-client";

export function PushDevice() {
  const t = useTranslations("notifications.push");
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    pushState().then((s) => live && setState(s), () => live && setState("unsupported"));
    return () => {
      live = false;
    };
  }, []);
  const act = (f: () => Promise<PushState>) => async () => {
    setBusy(true);
    try {
      setState(await f());
    } catch (e) {
      toast.error(t("failed", { message: e instanceof Error ? e.message : String(e) }));
    } finally {
      setBusy(false);
    }
  };
  const test = async () => {
    setBusy(true);
    try {
      const r = await sendTestPush();
      if (r.sent) toast.success(t("sent"));
      else toast.error(t("notSent"));
    } catch (e) {
      toast.error(t("failed", { message: e instanceof Error ? e.message : String(e) }));
    } finally {
      setBusy(false);
    }
  };
  if (!state) return null;
  return (
    <section className="grid gap-2 rounded-lg border-2 border-line p-3" data-push-device={state} aria-labelledby="push-device-title">
      <h3 id="push-device-title" className="flex items-center gap-2 font-semibold">
        <BellRing aria-hidden className="size-4" /> {t("title")}
      </h3>
      <p className="text-[14px] text-mute" aria-live="polite">{t(state)}</p>
      {(state === "off" || state === "on") && (
        <div className="flex flex-wrap gap-2">
          {state === "off" ? (
            <Button disabled={busy} onClick={act(turnPushOn)}>{t("turnOn")}</Button>
          ) : (
            <>
              <Button variant="outline" disabled={busy} onClick={test}>{t("test")}</Button>
              <Button variant="ghost" disabled={busy} onClick={act(turnPushOff)}>{t("turnOff")}</Button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
