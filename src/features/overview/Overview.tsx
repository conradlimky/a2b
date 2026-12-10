"use client";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, NativeSelect, TextInput } from "@/components/form";
import { Button } from "@/components/ui/button";
import { useUpdateTrip } from "@/data/hooks";
import type { TripBundle } from "@/domain/types";
import { useUser } from "@/features/account/RequireAuth";
import { CURRENCIES } from "@/lib/cities";
import { DatesEditor } from "./DatesEditor";
import { People } from "./People";
import { Sharing } from "./Sharing";
import { Activity } from "./Activity";
import { Section } from "./Section";
import { ExportPanel } from "@/features/export/ExportPanel";
import { GuidePublish } from "@/features/guides/GuidePublish";
import { deriveTrip } from "@/features/planner/derive";
import { ReadyCheck } from "./ReadyCheck";
import { useMemo } from "react";

function AboutForm({
  bundle,
  canEdit,
}: {
  bundle: TripBundle;
  canEdit: boolean;
}) {
  const t = useTranslations("overview");
  const tc = useTranslations("common");
  const { trip } = bundle;
  const [f, setF] = useState({
    title: trip.title,
    description: trip.description ?? "",
    currency: trip.currency,
    homeCurrency: trip.homeCurrency ?? "",
    budget: trip.budgetAmount?.toString() ?? "",
  });
  const save = useUpdateTrip(trip.id);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const budget = f.budget.trim() === "" ? null : Number(f.budget);
    save.mutate(
      {
        title: f.title.trim() || trip.title,
        description: f.description.trim(),
        currency: f.currency,
        homeCurrency: f.homeCurrency || null,
        budgetAmount: Number.isFinite(budget) ? budget : null,
      },
      {
        onSuccess: () => toast.success(tc("saved")),
        onError: (e) => toast.error(tc("error", { message: e.message })),
      },
    );
  };
  const currencies = [
    ...new Set([
      ...CURRENCIES,
      trip.currency,
      ...(trip.homeCurrency ? [trip.homeCurrency] : []),
    ]),
  ];
  return (
    <form onSubmit={submit} className="grid gap-5">
      <Section title={t("about")} seed={`${trip.id}-about`}>
        <fieldset disabled={!canEdit} className="grid gap-3">
          <Field label={t("titleLabel")}>
            {(id) => (
              <TextInput
                id={id}
                required
                maxLength={200}
                value={f.title}
                onChange={(e) => setF({ ...f, title: e.target.value })}
              />
            )}
          </Field>
          <Field label={t("description")}>
            {(id) => (
              <textarea
                id={id}
                rows={3}
                maxLength={4000}
                value={f.description}
                onChange={(e) => setF({ ...f, description: e.target.value })}
                className="rounded-lg border border-line bg-surface p-3 text-[15px] outline-none focus-visible:border-action focus-visible:ring-3 focus-visible:ring-action/30"
              />
            )}
          </Field>
        </fieldset>
      </Section>
      <Section title={t("money")} seed={`${trip.id}-money`}>
        <fieldset disabled={!canEdit} className="flex flex-wrap gap-3">
          <Field label={t("currency")}>
            {(id) => (
              <NativeSelect
                id={id}
                value={f.currency}
                onChange={(e) => setF({ ...f, currency: e.target.value })}
              >
                {currencies.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label={t("homeCurrency")}>
            {(id) => (
              <NativeSelect
                id={id}
                value={f.homeCurrency}
                onChange={(e) => setF({ ...f, homeCurrency: e.target.value })}
              >
                <option value="">—</option>
                {currencies.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label={`${t("budget")} (${f.currency})`}>
            {(id) => (
              <TextInput
                id={id}
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                value={f.budget}
                onChange={(e) => setF({ ...f, budget: e.target.value })}
                className="w-40"
              />
            )}
          </Field>
        </fieldset>
      </Section>
      {canEdit && (
        <Button
          type="submit"
          className="h-11 w-fit px-6"
          disabled={save.isPending}
        >
          {tc("save")}
        </Button>
      )}
    </form>
  );
}

export function Overview({ bundle }: { bundle: TripBundle }) {
  const t = useTranslations("overview");
  const user = useUser();
  const me = bundle.members.find((m) => m.userId === user.id);
  const canEdit = me?.role === "owner" || me?.role === "editor";
  const view = useMemo(() => deriveTrip(bundle), [bundle]);
  return (
    <div className="grid gap-5 px-[max(3vw,14px)] pt-5 pb-16">
      {!canEdit && (
        <p className="rounded-lg bg-sunk p-3 text-[14px]">{t("viewerNote")}</p>
      )}
      <Section title={t("ready")} seed={`${bundle.trip.id}-ready`}>
        <ReadyCheck view={view} />
      </Section>
      {/* key: reset the form when the saved trip changes */}
      <AboutForm
        key={`${bundle.trip.title}|${bundle.trip.currency}|${bundle.trip.budgetAmount}`}
        bundle={bundle}
        canEdit={canEdit}
      />
      <Section title={t("dates")} seed={`${bundle.trip.id}-dates`}>
        <DatesEditor
          key={`${bundle.trip.startDate}|${bundle.trip.numDays}`}
          bundle={bundle}
          canEdit={canEdit}
        />
      </Section>
      <Section title={t("people")} seed={`${bundle.trip.id}-people`}>
        <People
          tripId={bundle.trip.id}
          members={bundle.members}
          userId={user.id}
          isOwner={me?.role === "owner"}
        />
      </Section>
      <Section title={t("share")} seed={`${bundle.trip.id}-share`}>
        <Sharing trip={bundle.trip} isOwner={me?.role === "owner"} />
      </Section>
      <Section title={t("guide")} seed={`${bundle.trip.id}-guide`}>
        <GuidePublish tripId={bundle.trip.id} isOwner={me?.role === "owner"} />
      </Section>
      <Section title={t("export")} seed={`${bundle.trip.id}-export`}>
        <ExportPanel view={view} canEdit={canEdit} />
      </Section>
      <Section title={t("activity")} seed={`${bundle.trip.id}-activity`}>
        <Activity tripId={bundle.trip.id} members={bundle.members} />
      </Section>
    </div>
  );
}
