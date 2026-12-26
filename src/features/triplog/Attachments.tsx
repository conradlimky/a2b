"use client";
/** Files kept with a booking: open through a short-lived link; editors attach and remove. */
import { CloudDownload, FileText, HardDriveDownload, ImageIcon, Paperclip, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { openAttachment, useAddAttachment, useDeleteAttachment, useKeptFiles } from "@/data/triplog-hooks";
import { isNetworkError } from "@/data/offline";
import { ATTACHMENT_TYPES, MAX_BYTES, MAX_BYTES_DEMO } from "@/domain/attachments";
import type { Attachment } from "@/domain/types";
import { dataSource } from "@/data";

const size = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

export function Attachments({ tripId, reservationId, title, files, editable }: {
  tripId: string; reservationId: string; title: string; files: Attachment[]; editable: boolean;
}) {
  const t = useTranslations("triplog.files");
  const add = useAddAttachment(tripId);
  const del = useDeleteAttachment(tripId);
  const to = useTranslations("offline");
  const { kept, toggle } = useKeptFiles(tripId);
  const input = useRef<HTMLInputElement>(null);
  if (!files.length && !editable) return null;
  const mb = (dataSource() === "fixture" ? MAX_BYTES_DEMO : MAX_BYTES) / 1024 / 1024;

  function pick(list: FileList | null) {
    for (const file of Array.from(list ?? [])) {
      const id = toast.loading(t("uploading", { name: file.name }));
      add.mutate(
        { owner: { reservationId }, file },
        {
          onSuccess: () => toast.success(t("added", { name: file.name }), { id }),
          onError: (e) => toast.error(e.message, { id }),
        },
      );
    }
    if (input.current) input.current.value = "";
  }

  return (
    <div className="mt-2">
      {files.length > 0 && (
        <ul aria-label={t("label")} className="flex flex-wrap gap-1.5">
          {files.map((a) => {
            const Icon = a.mime.startsWith("image/") ? ImageIcon : FileText;
            return (
              <li key={a.id} className="flex items-center rounded-full border-2 border-line bg-sunk text-[13px]">
                <button
                  type="button"
                  aria-label={t("open", { name: a.name })}
                  onClick={() => openAttachment(a).catch((e: Error) => toast.error(isNetworkError(e) ? to("fileNeedsConnection") : e.message))}
                  className="flex min-h-9 items-center gap-1.5 rounded-full pr-1 pl-2.5 hover:underline"
                >
                  <Icon aria-hidden className="size-3.5 text-mute" />
                  <span className="max-w-48 truncate">{a.name}</span>
                  <span className="num text-mute">{size(a.size)}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={kept.has(a.id)}
                  aria-label={`${to("keepFile")}: ${a.name}`}
                  title={kept.has(a.id) ? to("keptFile") : to("keepFile")}
                  data-kept={kept.has(a.id)}
                  onClick={() => toggle.mutate(a, { onError: (e) => toast.error(isNetworkError(e) ? to("fileNeedsConnection") : e.message) })}
                  className={kept.has(a.id) ? "grid size-9 place-items-center rounded-full text-action" : "grid size-9 place-items-center rounded-full text-mute hover:text-ink"}
                >
                  {kept.has(a.id) ? <HardDriveDownload aria-hidden className="size-3.5" /> : <CloudDownload aria-hidden className="size-3.5" />}
                </button>
                {editable && (
                  <button
                    type="button"
                    aria-label={t("remove", { name: a.name })}
                    onClick={() => del.mutate(a.id, { onSuccess: () => toast.success(t("removed", { name: a.name })), onError: (e) => toast.error(e.message) })}
                    className="grid size-9 place-items-center rounded-full text-mute hover:text-ink"
                  >
                    <X aria-hidden className="size-3.5" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {editable && (
        <>
          <input
            ref={input}
            type="file"
            multiple
            hidden
            accept={ATTACHMENT_TYPES.join(",")}
            data-attach={reservationId}
            onChange={(e) => pick(e.target.files)}
          />
          <Button type="button" variant="ghost" size="sm" className="mt-1 -ml-2 text-mute" title={t("hint", { mb })}
            aria-label={t("attachFor", { title })} onClick={() => input.current?.click()}>
            <Paperclip aria-hidden /> {t("attach")}
          </Button>
        </>
      )}
    </div>
  );
}
