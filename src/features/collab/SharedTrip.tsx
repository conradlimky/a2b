"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { useSharedTrip } from "@/data/collab-hooks";
import { deriveTrip } from "@/features/planner/derive";
import { PlannerBody, PlannerSkeleton } from "@/features/planner/Planner";

/** The read-only trip behind a share link. */
export function SharedTrip({ token }: { token: string }) {
  const t = useTranslations("shared");
  const { data, isPending } = useSharedTrip(token);
  const view = useMemo(() => (data ? deriveTrip(data) : null), [data]);
  if (isPending) return <PlannerSkeleton />;
  if (!view)
    return (
      <main className="grid min-h-dvh place-items-center p-8 text-center">
        <div>
          <p className="text-[17px]">{t("missing")}</p>
          <Link href="/" className="mt-3 inline-block font-semibold text-action hover:underline">
            {t("openA2B")}
          </Link>
        </div>
      </main>
    );
  return <PlannerBody view={view} shared />;
}
