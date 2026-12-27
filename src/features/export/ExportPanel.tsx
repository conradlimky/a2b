"use client";
/** Overview → Export: KML (My Maps / Earth), calendar (ICS), PDF and print. Anyone on the trip. */
import { CalendarDays, FileDown, Luggage, Map as MapIcon, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { auth } from "@/data";
import type { TripView } from "@/features/planner/derive";
import { useStreetPaths } from "@/features/planner/legs";
import { usePlannerUi } from "@/features/planner/ui-store";
import { download, fileSlug } from "./download";
import { tripIcs } from "./ics";
import { tripKml } from "./kml";
import { ImportDialog } from "./ImportDialog";

export function ExportPanel({ view, canEdit }: { view: TripView; canEdit: boolean }) {
  const t = useTranslations("export");
  const streets = useStreetPaths(view);
  const [busy, setBusy] = useState(false);
  const name = fileSlug(view.bundle.trip.title);
  const pdf = async () => {
    setBusy(true);
    try {
      const { tripPdf } = await import("./pdf");
      const blob = await tripPdf(view, {
        days: (n) => t("pdf.days", { n }),
        stops: (n) => t("pdf.stops", { n }),
        bookings: t("pdf.bookings"),
        day: (n) => t("pdf.day", { n }),
        plan: (label, title) => t("pdf.plan", { label, title: title || "" }).trim(),
        noStops: t("pdf.noStops"),
        page: (n, of) => t("pdf.page", { n, of }),
        booking: (title, when) => (when ? `${title}  ·  ${when}` : title),
      });
      download(`${name}.pdf`, blob);
    } catch (e) {
      toast.error(t("failed", { message: e instanceof Error ? e.message : String(e) }));
    } finally {
      setBusy(false);
    }
  };
  const tripFile = async () => {
    const { tripFile: read } = await import("@/data/fixture/trip-file");
    download(`${name}.a2b.json`, read(view.bundle.trip.id), "application/json");
  };
  const print = () => {
    const ui = usePlannerUi.getState();
    ui.setItineraryView("list");
    ui.setTab("itinerary");
    setTimeout(() => window.print(), 300);
  };
  return (
    <div className="grid gap-3">
      <p className="text-[14px] text-mute">{t("hint")}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => download(`${name}.kml`, tripKml(view, streets), "application/vnd.google-earth.kml+xml")}>
          <MapIcon aria-hidden /> {t("kml")}
        </Button>
        <Button variant="outline" onClick={() => download(`${name}.ics`, tripIcs(view), "text/calendar")}>
          <CalendarDays aria-hidden /> {t("ics")}
        </Button>
        <Button variant="outline" onClick={pdf} disabled={busy}>
          <FileDown aria-hidden /> {busy ? t("making") : t("pdf.button")}
        </Button>
        <Button variant="outline" onClick={print}>
          <Printer aria-hidden /> {t("print")}
        </Button>
        {auth().kind === "fixture" && (
          <Button variant="outline" onClick={tripFile}>
            <Luggage aria-hidden /> {t("tripFile")}
          </Button>
        )}
      </div>
      {canEdit && (
        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
          <ImportDialog view={view} />
          <span className="text-[13px] text-mute">{t("importHint")}</span>
        </div>
      )}
    </div>
  );
}
