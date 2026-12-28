"use client";
/** Comments on a stop: everyone on the trip (viewers too) can post; @ suggests people to mention. */
import { Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { flushSync } from "react-dom";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAddComment, useDeleteComment, useUpdateComment } from "@/data/collab-hooks";
import { useSession } from "@/data/hooks";
import { findMentions, mentionParts, mentionQuery } from "@/domain/mentions";
import type { TripBundle } from "@/domain/types";
import { initials } from "@/features/account/UserMenu";
import { ago } from "@/features/overview/Activity";
import { personColour } from "@/features/live/live-store";
import { cn } from "@/lib/utils";

export function Comments({ bundle, itemId }: { bundle: TripBundle; itemId: string }) {
  const t = useTranslations("comments");
  const s = useSession();
  const user = s.status === "ready" ? s.user : null;
  const tripId = bundle.trip.id;
  const add = useAddComment(tripId);
  const del = useDeleteComment(tripId);
  const update = useUpdateComment(tripId);
  const [editing, setEditing] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [q, setQ] = useState<{ start: number; query: string } | null>(null);
  const [pick, setPick] = useState(0);
  const box = useRef<HTMLTextAreaElement>(null);
  const members = bundle.members.filter((m) => m.status === "active");
  const me = members.find((m) => m.userId === user?.id);
  const isOwner = me?.role === "owner";
  const list = bundle.comments.filter((c) => c.itemId === itemId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const name = (uid: string) => members.find((m) => m.userId === uid)?.displayName ?? "?";
  const options = q ? members.filter((m) => m.userId !== user?.id && m.displayName.toLowerCase().startsWith(q.query.toLowerCase())).slice(0, 6) : [];

  const insert = (displayName: string) => {
    if (!q) return;
    const end = q.start + 1 + q.query.length;
    const next = `${body.slice(0, q.start)}@${displayName} ${body.slice(end)}`;
    // commit now and place the caret in the same tick, so the next keystroke lands after the name
    flushSync(() => {
      setBody(next);
      setQ(null);
    });
    const at = q.start + displayName.length + 2;
    box.current?.focus();
    box.current?.setSelectionRange(at, at);
  };

  const post = () => {
    const text = body.trim();
    if (!text || !user) return;
    add.mutate(
      { id: crypto.randomUUID(), tripId, itemId, dayId: null, authorId: user.id, body: text, mentions: findMentions(text, members), createdAt: new Date().toISOString() },
      { onError: (e) => toast.error(e.message) },
    );
    setBody("");
    setQ(null);
  };

  return (
    <section aria-labelledby={`comments-${itemId}`} className="grid gap-2">
      <h3 id={`comments-${itemId}`} className="text-[13.5px] font-semibold">
        {t("title")} {list.length > 0 && <span className="font-normal text-mute">{list.length}</span>}
      </h3>
      {list.length ? (
        <ul className="grid gap-2.5">
          {list.map((c) => (
            <li key={c.id} data-comment className="flex gap-2 text-[14px]">
              <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full text-[11px] font-bold text-white" style={{ background: personColour(c.authorId) }}>
                {initials(name(c.authorId))}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] text-mute">
                  <b className="font-semibold text-ink">{name(c.authorId)}</b> · <time dateTime={c.createdAt}>{ago(c.createdAt)}</time>
                  {me && c.mentions.includes(me.id) && <span className="ml-1.5 rounded bg-action/15 px-1 font-semibold text-action">{t("mentionedYou")}</span>}
                </p>
                {editing === c.id ? (
                  <EditComment body={c.body} onClose={() => setEditing(null)}
                    onSave={(text) => update.mutate({ id: c.id, body: text, mentions: findMentions(text, members) }, { onError: (e) => toast.error(e.message) })} />
                ) : (
                <p className="break-words whitespace-pre-wrap">
                  {mentionParts(c.body, bundle.members).map((p, k) =>
                    p.memberId ? <span key={k} className="font-semibold text-action">{p.text}</span> : <span key={k}>{p.text}</span>,
                  )}
                </p>
                )}
              </div>
              {c.authorId === user?.id && editing !== c.id && (
                <Button variant="ghost" size="icon" className="size-8 text-mute" aria-label={t("edit")} data-rename onClick={() => setEditing(c.id)}>
                  <Pencil aria-hidden />
                </Button>
              )}
              {user && (c.authorId === user.id || isOwner) && (
                <Button variant="ghost" size="icon" className="size-8 text-mute" aria-label={t("delete", { name: name(c.authorId) })}
                  onClick={() => del.mutate(c.id, { onError: (e) => toast.error(e.message) })}>
                  <Trash2 aria-hidden />
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13.5px] text-mute">{t("empty")}</p>
      )}
      {me && (
        <div className="relative grid gap-1.5">
          <textarea
            ref={box}
            aria-label={t("label")}
            rows={2}
            maxLength={4000}
            value={body}
            placeholder={t("placeholder")}
            role="combobox"
            aria-expanded={options.length > 0}
            aria-controls={`mention-${itemId}`}
            aria-autocomplete="list"
            onChange={(e) => {
              setBody(e.target.value);
              setQ(mentionQuery(e.target.value, e.target.selectionStart));
              setPick(0);
            }}
            onKeyDown={(e) => {
              if (options.length) {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  setPick((k) => (k + (e.key === "ArrowDown" ? 1 : options.length - 1)) % options.length);
                  return;
                }
                if (e.key === "Enter" || e.key === "Tab") {
                  e.preventDefault();
                  insert(options[pick].displayName);
                  return;
                }
                if (e.key === "Escape") return setQ(null);
              }
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) post();
            }}
            className="rounded-lg border-2 border-line bg-surface px-3 py-2 text-[14.5px] outline-none focus-visible:border-action focus-visible:ring-3 focus-visible:ring-action/30"
          />
          {options.length > 0 && (
            <ul id={`mention-${itemId}`} role="listbox" aria-label={t("mentionList")} className="absolute top-full left-0 z-20 mt-1 min-w-48 rounded-lg border-2 border-line bg-surface p-1 shadow-lg">
              {options.map((m, k) => (
                <li key={m.id} role="option" aria-selected={k === pick}
                  onMouseDown={(e) => { e.preventDefault(); insert(m.displayName); }}
                  className={cn("cursor-pointer rounded-md px-2.5 py-1.5 text-[14px]", k === pick && "bg-sunk")}>
                  @{m.displayName}
                </li>
              ))}
            </ul>
          )}
          <Button className="h-10 w-fit justify-self-end" disabled={!body.trim()} onClick={post}>
            {t("post")}
          </Button>
        </div>
      )}
    </section>
  );
}

function EditComment({ body, onSave, onClose }: { body: string; onSave: (text: string) => void; onClose: () => void }) {
  const t = useTranslations("comments");
  const [text, setText] = useState(body);
  const el = useRef<HTMLDivElement>(null);
  const close = () => {
    const row = el.current?.closest("li");
    onClose();
    requestAnimationFrame(() => row?.querySelector<HTMLElement>("[data-rename]")?.focus());
  };
  const save = () => {
    if (!text.trim()) return;
    if (text.trim() !== body) onSave(text.trim());
    close();
  };
  return (
    <div ref={el} className="mt-1 grid gap-1.5">
      <textarea autoFocus aria-label={t("editLabel")} rows={2} maxLength={4000} value={text} data-own-escape
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape") close();
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) save();
        }}
        className="w-full rounded-lg border-2 border-line bg-surface px-3 py-2 text-[14.5px] outline-none focus-visible:border-action focus-visible:ring-3 focus-visible:ring-action/30" />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" className="h-10" onClick={close}>{t("cancel")}</Button>
        <Button className="h-10" disabled={!text.trim()} onClick={save}>{t("save")}</Button>
      </div>
    </div>
  );
}
