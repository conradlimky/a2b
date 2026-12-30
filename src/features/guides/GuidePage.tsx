"use client";
/** /guides/[slug]: a published guide in the read-only planner, with its author and "Use this guide". */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { toast } from "sonner";
import { avoidStart } from "@/city-packs/itineraries";
import { useCopyGuide, useGuide } from "@/data/guide-hooks";
import { useSession } from "@/data/hooks";
import { guideBundle, type Guide } from "@/domain/guides";
import { PageCard } from "@/design/PageHead";
import { PAGE } from "@/design/places";
import { PlannerBody, PlannerSkeleton } from "@/features/planner/Planner";
import { useTripView } from "@/features/planner/use-trip-view";

function Badge({ guide }: { guide: Guide }) {
  const t = useTranslations("guides.page");
  const s = useSession();
  const router = useRouter();
  const copy = useCopyGuide();
  const signedIn = s.status === "ready" && !!s.user;
  // a plan of the city's own that a closed day rules out for some start days
  const avoid = avoidStart(guide.slug);
  const weekdays = useTranslations("places").raw("weekdays") as string[];
  const use = () =>
    copy.mutate(guide, {
      onSuccess: (id) => {
        toast.success(t("copied"));
        router.push(`/trips/${id}`);
      },
      onError: (e) => toast.error(e.message),
    });
  return (
    <span className="flex flex-wrap items-center justify-end gap-2" data-guide-badge>
      <span className="panel-flat rounded-full px-3 py-1 text-[13px] font-bold">{t("by", { name: guide.authorName || t("someone") })}</span>
      {avoid.length > 0 && (
        <span className="panel-flat rounded-full px-3 py-1 text-[13px] font-bold" data-avoid-start>{t("avoidStart", { days: avoid.map((wd) => weekdays[wd]).join(", ") })}</span>
      )}
      {signedIn ? (
        <button type="button" onClick={use} disabled={copy.isPending}
          className="min-h-10 rounded-full bg-action px-4 text-[14px] font-bold text-action-ink shadow hover:opacity-90 disabled:opacity-70">
          {copy.isPending ? t("copying") : t("use")}
        </button>
      ) : (
        <Link href={`/sign-in?next=${encodeURIComponent(`/guides/${guide.slug}`)}`}
          className="inline-flex min-h-10 items-center rounded-full bg-action px-4 text-[14px] font-bold text-action-ink shadow hover:opacity-90">
          {t("signInToUse")}
        </Link>
      )}
    </span>
  );
}

export function GuidePage({ slug }: { slug: string }) {
  const t = useTranslations("guides.page");
  const { data, isPending } = useGuide(slug);
  const bundle = useMemo(() => (data ? guideBundle(data) : null), [data]);
  const { view, loading } = useTripView(bundle);
  if (isPending || loading) return <PlannerSkeleton />;
  if (!data || !view)
    return (
      <PageCard place={PAGE.lost}>
        <div>
          <p className="text-[17px]">{t("missing")}</p>
          <Link href="/explore" className="mt-3 inline-block font-semibold text-action hover:underline">{t("explore")}</Link>
        </div>
      </PageCard>
    );
  return <PlannerBody view={view} shared badge={<Badge guide={data} />} />;
}
