"use client";
/**
 * A stop's shared notes (D47 → D61). Editors type together (Yjs over the trip channel, saved a
 * moment after the last keystroke); viewers read. On join, peers send what we're missing.
 */
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import * as Y from "yjs";
import { useUpdateItem } from "@/data/hooks";
import type { Item } from "@/domain/types";
import { useLive } from "@/features/live/live-store";
import { applyEdit, FIELD, fromB64, loadInto, mapIndex, toB64 } from "./ynote";

const SAVE_MS = 700;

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

  if (!editable && !text) return null;
  return (
    <div className="grid gap-1.5">
      <label htmlFor={`notes-${item.id}`} className="text-[14px] font-semibold">
        {t("notes")}
      </label>
      <textarea
        id={`notes-${item.id}`}
        ref={area}
        data-notes={item.id}
        readOnly={!editable}
        maxLength={4000}
        rows={Math.min(10, Math.max(4, text.split("\n").length + 1))}
        defaultValue={text}
        placeholder={t("notesHint")}
        onChange={(e) => applyEdit(doc.getText(FIELD), e.target.value)}
        className="w-full resize-y rounded-lg border border-line bg-surface p-3 text-[15px] leading-relaxed outline-none read-only:border-transparent read-only:px-0 focus-visible:border-action focus-visible:ring-3 focus-visible:ring-action/30"
      />
    </div>
  );
}
