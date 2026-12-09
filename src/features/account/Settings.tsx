"use client";
import { NotificationBell } from "@/features/notifications/Bell";
import { NotificationSettings } from "@/features/notifications/NotificationSettings";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, NativeSelect, Segmented, TextInput } from "@/components/form";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { auth } from "@/data";
import { resetFixture } from "@/data/fixture/store";
import { useProfile, useUpdateProfile } from "@/data/hooks";
import type { Profile } from "@/data/types";
import { useQueryClient } from "@tanstack/react-query";
import { SnowCap } from "@/design/SnowCap";
import { CURRENCIES } from "@/lib/cities";
import { SkyBand } from "./SkyBand";
import { UserMenu } from "./UserMenu";

const MODES = ["transit", "walk", "drive", "cycle"] as const;

function ProfileForm({ profile }: { profile: Profile }) {
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const [p, setP] = useState(profile);
  const save = useUpdateProfile();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate(
      {
        name: p.name.trim() || profile.name,
        homeCurrency: p.homeCurrency,
        units: p.units,
        timeFormat: p.timeFormat,
        defaultTravelMode: p.defaultTravelMode,
      },
      {
        onSuccess: () => toast.success(tc("saved")),
        onError: (e) => toast.error(tc("error", { message: e.message })),
      },
    );
  };
  return (
    <form onSubmit={submit} className="grid gap-4">
      <Field label={t("displayName")}>
        {(id) => (
          <TextInput
            id={id}
            required
            maxLength={80}
            value={p.name}
            onChange={(e) => setP({ ...p, name: e.target.value })}
          />
        )}
      </Field>
      <Field label={t("homeCurrency")} hint={t("homeCurrencyHint")}>
        {(id, hint) => (
          <NativeSelect
            id={id}
            aria-describedby={hint}
            value={p.homeCurrency}
            onChange={(e) => setP({ ...p, homeCurrency: e.target.value })}
            className="w-40"
          >
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </NativeSelect>
        )}
      </Field>
      <div className="grid gap-1.5">
        <span className="text-[13.5px] font-semibold">{t("units")}</span>
        <Segmented
          label={t("units")}
          value={p.units}
          onChange={(units) => setP({ ...p, units })}
          options={[
            { value: "km", label: t("km") },
            { value: "mi", label: t("mi") },
          ]}
        />
      </div>
      <div className="grid gap-1.5">
        <span className="text-[13.5px] font-semibold">{t("timeFormat")}</span>
        <Segmented
          label={t("timeFormat")}
          value={p.timeFormat}
          onChange={(timeFormat) => setP({ ...p, timeFormat })}
          options={[
            { value: "24", label: t("h24") },
            { value: "12", label: t("h12") },
          ]}
        />
      </div>
      <Field label={t("travelMode")}>
        {(id) => (
          <NativeSelect
            id={id}
            value={p.defaultTravelMode}
            onChange={(e) =>
              setP({
                ...p,
                defaultTravelMode: e.target
                  .value as Profile["defaultTravelMode"],
              })
            }
            className="w-56"
          >
            {MODES.map((m) => (
              <option key={m} value={m}>
                {t(`modes.${m}`)}
              </option>
            ))}
          </NativeSelect>
        )}
      </Field>
      <Button
        type="submit"
        disabled={save.isPending}
        className="h-11 w-fit px-6 text-[15px]"
      >
        {tc("save")}
      </Button>
    </form>
  );
}

function DemoReset() {
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const qc = useQueryClient();
  return (
    <section className="relative rounded-[14px] border border-line bg-surface p-5">
      <SnowCap seed="demo-reset" />
      <h2 className="a2b-title text-[20px]">{t("demoData")}</h2>
      <p className="mt-1 mb-3 text-[13.5px] text-mute">{t("resetBody")}</p>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="outline" className="h-11">
            {t("reset")}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("reset")}?</AlertDialogTitle>
            <AlertDialogDescription>{t("resetBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tc("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                resetFixture();
                qc.invalidateQueries();
                toast.success(t("resetDone"));
              }}
            >
              {t("reset")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

export function Settings() {
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const tn = useTranslations("notifications.settings");
  const profile = useProfile();
  return (
    <>
      <SkyBand seed="settings" size={40} actions={<><NotificationBell /><UserMenu /></>} />
      <main className="mx-auto grid w-full max-w-[640px] gap-8 px-[max(5vw,16px)] pt-4 pb-16">
        <Link
          href="/"
          className="inline-flex w-fit items-center gap-1.5 font-semibold text-action hover:underline"
        >
          <ArrowLeft className="size-4" /> {tc("back")}
        </Link>
        <h1 className="a2b-title text-[30px]">{t("title")}</h1>
        <section className="relative rounded-[14px] border border-line bg-surface p-5">
          <SnowCap seed="profile" />
          <h2 className="a2b-title mb-4 text-[20px]">{t("profile")}</h2>
          {profile.data ? (
            <ProfileForm key={profile.data.id} profile={profile.data} />
          ) : (
            <Skeleton className="h-72" />
          )}
        </section>
        <section id="notifications" className="relative scroll-mt-6 rounded-[14px] border border-line bg-surface p-5" aria-labelledby="notif-h">
          <SnowCap seed="notifications" />
          <h2 id="notif-h" className="a2b-title mb-3 text-[20px]">{tn("title")}</h2>
          {profile.data ? <NotificationSettings profile={profile.data} /> : <Skeleton className="h-60" />}
        </section>
        {auth().kind === "fixture" && <DemoReset />}
      </main>
    </>
  );
}
