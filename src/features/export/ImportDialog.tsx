"use client";
/**
 * Import places (M10): pasted names, CSV or a CSV/KML file → a preview diff (the assistant's
 * ProposalView) → Accept adds the stops as one undoable change. Nothing is written before Accept.
 */
import { useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Field, NativeSelect } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useApplyProposal } from "@/data/ai-hooks";
import { keys } from "@/data/hooks";
import { proposalDiff, type DiffDay } from "@/domain/ai/diff";
import { proposalOps, type ProposalOps, type Skip } from "@/domain/ai/proposal";
import { importProposal, parseCsv, parseKml, type ImportRow } from "@/domain/import";
import type { TripBundle } from "@/domain/types";
import { ProposalView, type ProposalStatus } from "@/features/assistant/ProposalView";
import { resolvePlace, stillFits } from "@/features/assistant/resolve";
import type { TripView } from "@/features/planner/derive";
import { fmtDay } from "@/lib/format";

const MAX_BYTES = 2 * 1024 * 1024;
type Format = "names" | "csv" | "kml";

export function readImport(text: string): { format: Format; rows: ImportRow[] } {
  const s = text.trim();
  if (s.startsWith("<")) return { format: "kml", rows: parseKml(s) };
  const rows = parseCsv(s);
  return { format: /^[^\n]*,/.test(s) && /(^|,)\s*"?(name|title|place|stop)"?\s*(,|$)/im.test(s.split("\n")[0]) ? "csv" : "names", rows };
}

interface Preview {
  ops: ProposalOps;
  diff: DiffDay[];
  skipped: Skip[];
  status: ProposalStatus;
}

export function ImportDialog({ view }: { view: TripView }) {
  const t = useTranslations("export.import");
  const b = view.bundle;
  const qc = useQueryClient();
  const apply = useApplyProposal(b.trip.id, "import");
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [dayId, setDayId] = useState(view.days[0]?.day.id ?? "");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const parsed = text.trim() ? readImport(text) : null;

  const reset = () => {
    setText("");
    setPreview(null);
  };
  const pick = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_BYTES) return toast.error(t("tooBig"));
    setText(await f.text());
    setPreview(null);
  };
  const run = async () => {
    if (!parsed?.rows.length) return toast.error(t("nothing"));
    setBusy(true);
    try {
      const now = qc.getQueryData<TripBundle>(keys.trip(b.trip.id)) ?? b;
      const p = await importProposal(now, parsed.rows, dayId, resolvePlace);
      const ops = proposalOps(now, p, () => crypto.randomUUID());
      setPreview({ ops, diff: proposalDiff(now, ops), skipped: p.skipped, status: "open" });
    } finally {
      setBusy(false);
    }
  };
  const accept = () => {
    if (!preview) return;
    const now = qc.getQueryData<TripBundle>(keys.trip(b.trip.id)) ?? b;
    if (!stillFits(now, preview.ops)) {
      toast.error(t("stale"));
      return setPreview(null);
    }
    setPreview({ ...preview, status: "accepted" });
    apply.mutate(preview.ops, {
      onSuccess: () => {
        toast.success(t("added", { n: preview.ops.add.length }));
        setOpen(false);
        reset();
      },
      onError: (e) => {
        setPreview({ ...preview, status: "open" });
        toast.error(e.message);
      },
    });
  };

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Upload aria-hidden /> {t("button")}
      </Button>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg" data-import>
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("description")}</DialogDescription>
          </DialogHeader>
          <Field label={t("text")}>
            {(id) => (
              <Textarea id={id} rows={6} value={text} maxLength={MAX_BYTES}
                onChange={(e) => { setText(e.target.value); setPreview(null); }} className="font-mono text-[13px]" />
            )}
          </Field>
          <label className="inline-flex min-h-11 w-fit cursor-pointer items-center gap-2 rounded-md border-2 border-line px-3 font-semibold hover:bg-sunk focus-within:ring-2 focus-within:ring-action">
            <Upload aria-hidden className="size-4" /> {t("file")}
            <input type="file" accept=".csv,.kml,.txt,text/csv,application/vnd.google-earth.kml+xml" className="sr-only"
              onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          <Field label={t("day")} hint={t("rowDay")}>
            {(id) => (
              <NativeSelect id={id} value={dayId} onChange={(e) => { setDayId(e.target.value); setPreview(null); }}>
                {view.days.map((d) => (
                  <option key={d.day.id} value={d.day.id}>{d.date ? t("dayOption", { n: d.n, date: fmtDay(d.date) }) : t("dayOnly", { n: d.n })}</option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <div className="flex items-center gap-3">
            <Button onClick={run} disabled={busy || !parsed?.rows.length}>{busy ? t("reading") : t("preview")}</Button>
            {parsed && <span className="text-[13px] text-mute" data-import-found>{t("found", { format: t(parsed.format), n: parsed.rows.length })}</span>}
          </div>
          {preview && (
            <ProposalView diff={preview.diff} skipped={preview.skipped} status={preview.status} busy={apply.isPending}
              onAccept={accept} onReject={() => setPreview({ ...preview, status: "rejected" })} />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
