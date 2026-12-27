"use client";
/** The home-currency view's rate: stored on the trip with its date, refreshed only on request. */
import { RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useUpdateTrip } from "@/data/hooks";
import type { Trip } from "@/domain/types";
import { fmtShortDate } from "@/lib/format";
import { providers } from "@/providers/registry";

export function HomeRate({ trip, editable }: { trip: Trip; editable: boolean }) {
  const t = useTranslations("budget");
  const tc = useTranslations("common");
  const update = useUpdateTrip(trip.id);
  const [busy, setBusy] = useState(false);
  const home = trip.homeCurrency;
  if (!home || home === trip.currency) return null;

  async function refresh() {
    setBusy(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const r = await providers().fx.rate(trip.currency, home!, today);
      update.mutate({ homeRate: r.rate, homeRateDate: r.date }, { onError: (e) => toast.error(tc("error", { message: e.message })) });
    } catch (e) {
      toast.error(tc("error", { message: (e as Error).message }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <p className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-mute">
      {trip.homeRate
        ? t("homeRate", { from: trip.currency, to: home, rate: Number(trip.homeRate.toPrecision(4)), date: trip.homeRateDate ? fmtShortDate(trip.homeRateDate) : "" })
        : t("noHomeRate", { to: home })}
      {editable && (
        <Button variant="ghost" size="sm" className="min-h-9" onClick={refresh} disabled={busy}>
          <RefreshCw /> {t("refreshRate")}
        </Button>
      )}
    </p>
  );
}
