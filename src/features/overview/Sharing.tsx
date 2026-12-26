"use client";
import { Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useSharing } from "@/data/collab-hooks";
import type { Trip } from "@/domain/types";

/** Owner switches the read-only link on or off; everyone on the trip can copy it while it is on. */
export function Sharing({ trip, isOwner }: { trip: Trip; isOwner: boolean }) {
  const t = useTranslations("overview");
  const tc = useTranslations("common");
  const share = useSharing(trip.id);
  const on = trip.visibility === "link" && !!trip.shareToken;
  // Uncontrolled, so a click shows at once; it remounts when the saved value changes or a save fails.
  const [failed, setFailed] = useState(0);
  const url = on && typeof window !== "undefined" ? `${window.location.origin}/s/${trip.shareToken}` : "";
  return (
    <div className="grid gap-2">
      <label className="flex min-h-11 items-center gap-2.5 font-semibold">
        <input
          type="checkbox"
          className="size-4 accent-[var(--action)]"
          key={`${on}-${failed}`}
          defaultChecked={on}
          disabled={!isOwner || share.isPending}
          onChange={(e) =>
            share.mutate(e.target.checked, {
              onError: (err) => {
                setFailed((n) => n + 1);
                toast.error(tc("error", { message: err.message }));
              },
            })
          }
        />
        {t("shareOn")}
      </label>
      <p className="text-[13px] text-mute">{on ? t("shareHint") : t("shareOffHint")}</p>
      {on && (
        <div className="flex gap-2">
          <input readOnly aria-label={t("shareLinkLabel")} value={url} onFocus={(e) => e.target.select()}
            className="h-11 min-w-0 flex-1 rounded-lg border-2 border-line bg-sunk px-3 text-[14px]" />
          <Button variant="outline" className="h-11" onClick={() => navigator.clipboard.writeText(url).then(() => toast.success(t("linkCopied")), () => toast.message(url))}>
            <Copy /> {t("copyLink")}
          </Button>
        </div>
      )}
    </div>
  );
}
