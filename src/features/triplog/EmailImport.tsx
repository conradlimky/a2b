"use client";
/**
 * "Import from email" (M9): paste a confirmation (or pick one from a connected mailbox), read it
 * with the email parser, and add what it finds to this trip as "Needs review" bookings. The
 * person's own import address is shown for forwarding; the webhook does the same matching.
 */
import { Copy, Inbox, Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useProfile } from "@/data/hooks";
import { useSaveReservation } from "@/data/triplog-hooks";
import { matchTrip, sameBooking, toReservation } from "@/domain/email-import";
import type { Reservation, TripBundle } from "@/domain/types";
import { inboundAddress } from "@/lib/inbound";
import type { SampleEmail } from "@/providers/email";
import { providers } from "@/providers/registry";
import { describeBooking } from "./describe";

const GMAIL = process.env.NEXT_PUBLIC_GMAIL_IMPORT === "1";

interface Found {
  r: Reservation;
  fits: boolean;
  dupe: Reservation | null;
  added: boolean;
}

export function EmailImport({ bundle, open, onClose }: { bundle: TripBundle; open: boolean; onClose: () => void }) {
  const t = useTranslations("triplog.email");
  const tl = useTranslations("triplog");
  const profile = useProfile(open);
  const save = useSaveReservation(bundle.trip.id);
  const [text, setText] = useState("");
  const [subject, setSubject] = useState("");
  const [found, setFound] = useState<Found[] | null>(null);
  const [mail, setMail] = useState<SampleEmail[] | null>(null);
  const address = profile.data ? inboundAddress(profile.data.inboundToken) : null;

  const read = async () => {
    const parsed = await providers().emailParser.parse(text, subject);
    setFound(
      parsed.map((p) => ({
        r: toReservation(p, bundle.trip, crypto.randomUUID(), subject),
        fits: !!matchTrip(p, [bundle.trip], text),
        dupe: sameBooking(p, bundle.reservations),
        added: false,
      })),
    );
  };
  const add = (f: Found) =>
    save.save(f.r, false, {
      onSuccess: () => {
        toast.success(t("added", { title: f.r.title }));
        setFound((xs) => xs?.map((x) => (x.r.id === f.r.id ? { ...x, added: true } : x)) ?? null);
      },
      onError: (e) => toast.error(e.message),
    });
  const reset = () => {
    setText("");
    setSubject("");
    setFound(null);
    setMail(null);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { reset(); onClose(); } }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg" data-email-import>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {address && (
          <div className="flex items-center gap-2 rounded-lg bg-sunk p-2.5 text-[13.5px]">
            <Mail aria-hidden className="size-4 shrink-0 text-mute" />
            <span className="min-w-0 flex-1">
              {t("forward")} <code className="block font-semibold [overflow-wrap:anywhere]" data-inbound-address>{address}</code>
            </span>
            <Button variant="ghost" size="icon" className="size-9" aria-label={t("copy")}
              onClick={() => navigator.clipboard?.writeText(address).then(() => toast.success(t("copied")), () => undefined)}>
              <Copy aria-hidden />
            </Button>
          </div>
        )}
        {GMAIL && (
          <div className="grid gap-2">
            <Button variant="outline" onClick={async () => setMail(await providers().mailbox.recentConfirmations())}>
              <Inbox aria-hidden /> {t("checkGmail")}
            </Button>
            {mail && (
              <ul className="grid gap-1" aria-label={t("mailList")}>
                {mail.map((m) => (
                  <li key={m.subject}>
                    <button type="button" className="min-h-11 w-full rounded-md px-2 text-left hover:bg-sunk"
                      onClick={() => { setText(m.text); setSubject(m.subject); setFound(null); }}>
                      <span className="block font-semibold">{m.subject}</span>
                      <span className="block text-[12.5px] text-mute">{m.from}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <label className="grid gap-1.5">
          <span className="font-semibold">{t("paste")}</span>
          <Textarea value={text} rows={8} onChange={(e) => { setText(e.target.value); setFound(null); }} placeholder={t("placeholder")} />
        </label>
        <Button onClick={read} disabled={!text.trim()}>{t("read")}</Button>
        {found && found.length === 0 && <p className="text-mute" role="status">{t("nothing")}</p>}
        {found && found.length > 0 && (
          <ul className="grid gap-2" role="status">
            {found.map((f) => {
              const lines = describeBooking(f.r, (k, v) => tl(k, v), bundle.trip.timezone);
              return (
                <li key={f.r.id} className="rounded-lg border-2 border-line p-3" data-found={f.r.type}>
                  <p className="font-semibold">{f.r.title} <span className="text-[12.5px] font-medium text-mute">{tl(`types.${f.r.type}`)}</span></p>
                  {lines && <p className="num text-[14px]">{lines.main}{lines.detail ? ` · ${lines.detail}` : ""}</p>}
                  {f.r.confirmationNo && <p className="num text-[13px] text-mute">{tl("confirmation", { code: f.r.confirmationNo })}</p>}
                  <p className={f.fits ? "text-[13px] text-mute" : "text-[13px] font-semibold text-warn"}>{f.fits ? t("fits") : t("outside")}</p>
                  {f.dupe && <p className="text-[13px] text-warn">{t("dupe", { title: f.dupe.title })}</p>}
                  <Button className="mt-2" variant={f.added ? "outline" : "default"} disabled={f.added} onClick={() => add(f)}>
                    {f.added ? t("addedShort") : t("add")}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
