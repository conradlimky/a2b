"use client";
/**
 * A stop's shared notes (D47 → D61). Editors type together (Yjs over the trip channel, saved a
 * moment after the last keystroke); viewers read. On join, peers send what we're missing.
 */
import { Bold, List } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import * as Y from "yjs";
import { RichText } from "@/components/RichText";
import { useUpdateItem } from "@/data/hooks";
import type { Item } from "@/domain/types";
import { useLive } from "@/features/live/live-store";
import { toggleBold, toggleList, type Edit } from "@/lib/rich";
import { applyEdit, FIELD, fromB64, loadInto, mapIndex, toB64 } from "./ynote";

const SAVE_MS = 700;
const MAX = 4000;

export function StopNotes({ item, editable }: { item: Item; editable: boolean }) {
  const t = useTranslations("places");
  const channel = useLive((s) => s.channel);
  const update = useUpdateItem(item.tripId);
  const save = useRef(update.mutate);
  useEffect(() => {
    save.current = update.mutate;
  });
  const area = useRef<HTMLTextAreaElement>(null);
  const [doc] = useState(() => {
    const d = new Y.Doc();
    loadInto(d, item.notesYdoc, item.notes);
    return d;
  });
  const [text, setText] = useState(() => doc.getText(FIELD).toString());
  // new notes open ready to type; written ones open as they read (someone else typing never flips it)
  const [editing, setEditing] = useState(!text);
  const key = `item:${item.id}`;

  // state saved by someone else (after a refetch) merges in; Yjs ignores what we already have
  useEffect(() => {
    if (item.notesYdoc) Y.applyUpdate(doc, fromB64(item.notesYdoc), "remote");
  }, [doc, item.notesYdoc]);

  useEffect(() => {
    const yt = doc.getText(FIELD);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pending = false;
    const flush = () => {
      pending = false;
      save.current({ id: item.id, patch: { notes: yt.toString(), notesYdoc: toB64(Y.encodeStateAsUpdate(doc)) } });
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
  }, [doc, channel, key, item.id]);

  const format = (change: (e: Edit) => Edit) => {
    const el = area.current;
    if (!el) return;
    const next = change({ text: el.value, from: el.selectionStart, to: el.selectionEnd });
    if (next.text.length > MAX) return;
    el.value = next.text;
    el.focus();
    el.setSelectionRange(next.from, next.to);
    applyEdit(doc.getText(FIELD), next.text);
  };

  if (!editable && !text) return null;
  const tool = "grid size-9 place-items-center rounded-full hover:bg-pop hover:text-pop-ink";
  return (
    <div className="grid gap-1.5" role="group" aria-labelledby={`notes-h-${item.id}`}>
      <div className="flex min-h-9 items-center gap-1">
        <span id={`notes-h-${item.id}`} className="flex-1 text-[14px] font-semibold">{t("notes")}</span>
        {editable && editing && (
          <>
            <button type="button" className={tool} aria-label={t("bold")} onClick={() => format(toggleBold)}><Bold aria-hidden className="size-4" /></button>
            <button type="button" className={tool} aria-label={t("bullets")} onClick={() => format(toggleList)}><List aria-hidden className="size-4" /></button>
          </>
        )}
        {editable && text && (
          <button type="button" className="min-h-9 rounded-full px-3 text-[14px] font-semibold text-action hover:bg-pop hover:text-pop-ink" onClick={() => setEditing(!editing)}>
            {t(editing ? "notesDone" : "notesEdit")}
          </button>
        )}
      </div>
      {editable && (editing || !text) ? (
        <textarea
          ref={area}
          aria-label={t("notes")}
          data-notes={item.id}
          maxLength={MAX}
          rows={Math.min(10, Math.max(4, text.split("\n").length + 1))}
          defaultValue={text}
          placeholder={t("notesHint")}
          onChange={(e) => applyEdit(doc.getText(FIELD), e.target.value)}
          onKeyDown={(e) => {
            if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "b") return;
            e.preventDefault();
            format(toggleBold);
          }}
          className="w-full resize-y rounded-2xl border-2 border-line bg-surface p-3 text-[15px] leading-relaxed outline-none hover:border-edge focus-visible:border-edge focus-visible:ring-3 focus-visible:ring-action/40"
        />
      ) : (
        <div data-notes-view={item.id} className="grid gap-1.5 text-[15px] leading-relaxed"><RichText text={text} /></div>
      )}
    </div>
  );
}
