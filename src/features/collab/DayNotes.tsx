"use client";
/**
 * A day's shared notes. Editors type together (Yjs over the trip channel, saved a moment after
 * the last keystroke); viewers read. On join, peers send what we're missing.
 */
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import * as Y from "yjs";
import { useUpdateDay } from "@/data/planner-hooks";
import type { Day } from "@/domain/types";
import { useLive } from "@/features/live/live-store";
import { applyEdit, FIELD, fromB64, loadInto, mapIndex, toB64 } from "./ynote";

const SAVE_MS = 700;

export function DayNotes({ tripId, day, n, editable }: { tripId: string; day: Day; n: number; editable: boolean }) {
  const t = useTranslations("notes");
  const channel = useLive((s) => s.channel);
  const update = useUpdateDay(tripId);
  const save = useRef(update.mutate);
  useEffect(() => {
    save.current = update.mutate;
  });
  const area = useRef<HTMLTextAreaElement>(null);
  const [doc] = useState(() => {
    const d = new Y.Doc();
    loadInto(d, day.notesYdoc, day.notes);
    return d;
  });
  const [text, setText] = useState(() => doc.getText(FIELD).toString());
  const [open, setOpen] = useState(false);
  const key = `day:${day.id}`;

  // state saved by someone else (after a refetch) merges in; Yjs ignores what we already have
  useEffect(() => {
    if (day.notesYdoc) Y.applyUpdate(doc, fromB64(day.notesYdoc), "remote");
  }, [doc, day.notesYdoc]);

  useEffect(() => {
    const yt = doc.getText(FIELD);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pending = false;
    const flush = () => {
      pending = false;
      save.current({ id: day.id, patch: { notes: yt.toString(), notesYdoc: toB64(Y.encodeStateAsUpdate(doc)) } });
    };
    // The text area is uncontrolled and updated in the same tick as the remote change, so its
    // value always equals the Y.Text when the next keystroke is diffed (no re-render race).
    const onText = (e: Y.YTextEvent) => {
      const next = yt.toString();
      const el = area.current;
      if (el && e.transaction.origin !== "local" && el.value !== next) {
        const focused = document.activeElement === el;
        const [a, b] = [el.selectionStart, el.selectionEnd];
        el.value = next;
        if (focused) el.setSelectionRange(mapIndex(e.delta as never, a), mapIndex(e.delta as never, b));
      }
      setText(next);
    };
    yt.observe(onText);
    const onUpdate = (u: Uint8Array, origin: unknown) => {
      if (origin !== "local") return;
      channel?.send("y", { key, u: toB64(u) });
      clearTimeout(timer);
      pending = true;
      timer = setTimeout(flush, SAVE_MS);
    };
    doc.on("update", onUpdate);
    const offs = channel
      ? [
          channel.on("y", (p) => p.key === key && Y.applyUpdate(doc, fromB64(p.u as string), "remote")),
          channel.on("y-sync", (p) => {
            if (p.key !== key) return;
            const diff = Y.encodeStateAsUpdate(doc, fromB64(p.sv as string));
            if (diff.length > 2) channel.send("y", { key, u: toB64(diff) });
          }),
        ]
      : [];
    channel?.send("y-sync", { key, sv: toB64(Y.encodeStateVector(doc)) });
    return () => {
      yt.unobserve(onText);
      doc.off("update", onUpdate);
      offs.forEach((off) => off());
      clearTimeout(timer);
      if (pending) flush();
    };
  }, [doc, channel, key, day.id]);

  if (!editable && !text) return null;
  if (!text && !open)
    return (
      <button type="button" onClick={() => { setOpen(true); requestAnimationFrame(() => area.current?.focus()); }}
        className="mt-1 min-h-9 text-[13px] font-semibold text-mute hover:text-ink" aria-label={t("label", { n })}>
        + {t("show")}
      </button>
    );
  return (
    <div className="mt-2">
      <label htmlFor={`notes-${day.id}`} className="sr-only">
        {t("label", { n })}
      </label>
      <textarea
        id={`notes-${day.id}`}
        ref={area}
        data-notes={day.id}
        readOnly={!editable}
        rows={Math.min(8, Math.max(2, text.split("\n").length))}
        defaultValue={text}
        placeholder={t("placeholder")}
        onChange={(e) => applyEdit(doc.getText(FIELD), e.target.value)}
        className="w-full resize-y rounded-lg border border-dashed border-line bg-transparent px-3 py-2 text-[14px] leading-relaxed outline-none read-only:border-transparent read-only:px-0 focus-visible:border-solid focus-visible:border-action"
      />
    </div>
  );
}
