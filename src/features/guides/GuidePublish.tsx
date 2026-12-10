"use client";
/** Overview → Guide: the owner publishes the plan as a public guide (allow-listed copy), updates or withdraws it. */
import { BookOpenText, Copy } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Field } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { usePublishGuide, useTripGuide, useUnpublishGuide } from "@/data/guide-hooks";

export function GuidePublish({ tripId, isOwner }: { tripId: string; isOwner: boolean }) {
  const t = useTranslations("guides.publish");
  const tc = useTranslations("common");
  const { data: guide, isPending } = useTripGuide(tripId);
  const publish = usePublishGuide(tripId);
  const unpublish = useUnpublishGuide(tripId);
  const [summary, setSummary] = useState<string | null>(null);
  if (isPending) return <Skeleton className="h-24" />;
  const text = summary ?? guide?.summary ?? "";
  const onError = (e: Error) => toast.error(tc("error", { message: e.message }));
  const href = guide ? `/guides/${guide.slug}` : "";
  const go = () => publish.mutate(text, { onSuccess: () => toast.success(guide ? t("updated") : t("published")), onError });
  return (
    <div className="grid gap-3" data-guide-publish={guide ? "published" : "draft"}>
      <p className="text-[14px] text-mute">{t("what")}</p>
      {guide && (
        <p className="flex flex-wrap items-center gap-2 text-[14px]">
          <BookOpenText aria-hidden className="size-4 text-action" />
          <Link href={href} className="font-semibold text-action hover:underline" data-guide-link>
            {t("live", { title: guide.title })}
          </Link>
          <button
            type="button"
            onClick={() => navigator.clipboard.writeText(`${window.location.origin}${href}`).then(() => toast.success(t("copied")))}
            className="inline-flex min-h-9 items-center gap-1 rounded px-2 text-[13px] font-semibold text-action hover:bg-sunk"
          >
            <Copy aria-hidden className="size-3.5" /> {t("copy")}
          </button>
        </p>
      )}
      {isOwner ? (
        <>
          <Field label={t("summary")} hint={t("summaryHint")}>
            {(id, hintId) => (
              <Textarea id={id} aria-describedby={hintId} rows={2} maxLength={500} value={text} onChange={(e) => setSummary(e.target.value)} />
            )}
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button onClick={go} disabled={publish.isPending}>
              {guide ? t("update") : t("publish")}
            </Button>
            {guide && (
              <Button variant="outline" disabled={unpublish.isPending}
                onClick={() => unpublish.mutate(undefined, { onSuccess: () => toast.success(t("withdrawn")), onError })}>
                {t("withdraw")}
              </Button>
            )}
          </div>
        </>
      ) : (
        !guide && <p className="text-[14px] text-mute">{t("ownerOnly")}</p>
      )}
    </div>
  );
}
