"use client";
import { Minus, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Field, NativeSelect, Segmented, TextInput } from "@/components/form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { builtInSlug } from "@/city-packs/itineraries";
import { packMeta } from "@/city-packs/meta";
import { useCreateTripWith } from "@/data/guide-hooks";
import { useProfile } from "@/data/hooks";
import {
  defaultTitle,
  MAX_DAYS,
  tripLength,
  type Destination,
  type NewTripInput,
} from "@/domain/trip-ops";
import { useUser } from "@/features/account/RequireAuth";
import { DestinationPicker } from "./DestinationPicker";

type Invite = NewTripInput["invites"][number];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function NewTripDialog({ trigger }: { trigger: ReactNode }) {
  const t = useTranslations("newTrip");
  const tc = useTranslations("common");
  const router = useRouter();
  const user = useUser();
  const profile = useProfile().data;
  const create = useCreateTripWith();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [dests, setDests] = useState<Destination[]>([]);
  const [dated, setDated] = useState<"dates" | "days">("dates");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [days, setDays] = useState(3);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Invite["role"]>("editor");
  const [title, setTitle] = useState("");
  /** days of the city's own plan to start from; "0" = an empty trip */
  const [plan, setPlan] = useState("0");

  const n =
    dated === "dates" && start && end ? tripLength(start, end, 1) : days;
  const datesBad =
    dated === "dates" && (!start || !end || end < start || n > MAX_DAYS);
  // the first place's own plans that fit in the trip (D126): a plan always starts on day 1
  const city = packMeta(dests[0]?.cityPack);
  const plans = (city?.itineraries ?? []).map((i) => i.days).filter((d) => d <= n).sort((a, b) => a - b);
  const startWith = plans.includes(Number(plan)) ? Number(plan) : 0;
  const reset = () => {
    setStep(1);
    setPlan("0");
    setDests([]);
    setStart("");
    setEnd("");
    setDays(3);
    setInvites([]);
    setTitle("");
  };
  const addInvite = () => {
    const e = email.trim().toLowerCase();
    if (!EMAIL.test(e) || invites.some((i) => i.email === e)) return;
    setInvites([...invites, { email: e, role }]);
    setEmail("");
  };
  const submit = () =>
    create.mutate(
      {
        plan: city && startWith ? builtInSlug(city.id, startWith) : null,
        input: {
          title: title.trim() || undefined,
          destinations: dests,
          startDate: dated === "dates" ? start : null,
          endDate: dated === "dates" ? end : null,
          numDays: n,
          homeCurrency: profile?.homeCurrency ?? null,
          owner: { userId: user.id, displayName: profile?.name ?? user.name },
          invites,
        },
      },
      {
        onSuccess: ({ id, failed }) => {
          if (failed) toast.error(tc("error", { message: failed }));
          else toast.success(t("created"));
          setOpen(false);
          reset();
          router.push(`/trips/${id}`);
        },
        onError: (e) => toast.error(tc("error", { message: e.message })),
      },
    );

  return (
    <Dialog open={open} onOpenChange={(o) => (setOpen(o), o || reset())}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="a2b-title text-[22px]">
            {[t("where"), t("when"), t("who")][step - 1]}
          </DialogTitle>
          <DialogDescription>{t("step", { n: step })}</DialogDescription>
        </DialogHeader>

        {step === 1 && (
          <div className="grid gap-2">
            <DestinationPicker value={dests} onChange={setDests} />
            <p className="text-[12.5px] text-mute">{t("whereHint")}</p>
          </div>
        )}

        {step === 2 && (
          <div className="grid gap-4">
            <Segmented
              label={t("when")}
              value={dated}
              onChange={setDated}
              options={[
                { value: "dates", label: t("pickDates") },
                { value: "days", label: t("dontKnow") },
              ]}
            />
            {dated === "dates" ? (
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("start")}>
                  {(id) => (
                    <TextInput
                      id={id}
                      type="date"
                      value={start}
                      onChange={(e) => (
                        setStart(e.target.value),
                        end < e.target.value && setEnd(e.target.value)
                      )}
                    />
                  )}
                </Field>
                <Field label={t("end")}>
                  {(id) => (
                    <TextInput
                      id={id}
                      type="date"
                      min={start || undefined}
                      value={end}
                      onChange={(e) => setEnd(e.target.value)}
                    />
                  )}
                </Field>
                {start && end && end < start && (
                  <p className="col-span-2 text-[13px] text-warn">
                    {t("endBeforeStart")}
                  </p>
                )}
                {start && end && end >= start && (
                  <p className={`col-span-2 text-[13.5px] ${n > MAX_DAYS ? "text-warn" : "text-mute"}`}>
                    {n > MAX_DAYS ? t("tooLong", { count: MAX_DAYS }) : t("days", { count: n })}
                  </p>
                )}
              </div>
            ) : (
              <div className="grid gap-1.5">
                <span className="text-[13.5px] font-semibold">
                  {t("howMany")}
                </span>
                <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-lg"
                    aria-label="−1"
                    onClick={() => setDays(Math.max(1, days - 1))}
                  >
                    <Minus />
                  </Button>
                  <output
                    aria-live="polite"
                    className="num min-w-24 text-center text-[20px] font-bold"
                  >
                    {t("days", { count: days })}
                  </output>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-lg"
                    aria-label="+1"
                    onClick={() => setDays(Math.min(MAX_DAYS, days + 1))}
                  >
                    <Plus />
                  </Button>
                </div>
              </div>
            )}
            {plans.length > 0 && (
              <div className="grid gap-1.5">
                <span className="text-[13.5px] font-semibold">{t("startWith")}</span>
                <Segmented
                  label={t("startWith")}
                  value={String(startWith)}
                  onChange={setPlan}
                  options={[{ value: "0", label: t("startEmpty") }, ...plans.map((d) => ({ value: String(d), label: t("startPlan", { days: d }) }))]}
                />
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="grid gap-4">
            <Field label={t("name")}>
              {(id) => (
                <TextInput
                  id={id}
                  value={title}
                  placeholder={defaultTitle(dests, n)}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={200}
                />
              )}
            </Field>
            <div className="grid gap-1.5">
              <span className="text-[13.5px] font-semibold">{t("who")}</span>
              <form
                className="flex flex-wrap gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  addInvite();
                }}
              >
                <TextInput
                  type="email"
                  className="basis-full"
                  aria-label={t("inviteEmail")}
                  placeholder={t("inviteEmail")}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <NativeSelect
                  className="flex-1"
                  aria-label={t("role")}
                  value={role}
                  onChange={(e) => setRole(e.target.value as Invite["role"])}
                >
                  <option value="editor">{t("editor")}</option>
                  <option value="viewer">{t("viewer")}</option>
                </NativeSelect>
                <Button type="submit" variant="outline" className="h-11">
                  {t("add")}
                </Button>
              </form>
              <ul className="grid gap-1">
                {invites.map((i) => (
                  <li
                    key={i.email}
                    className="flex items-center gap-2 text-[14px]"
                  >
                    <span className="flex-1">{i.email}</span>
                    <span className="text-mute">{t(i.role)}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={tc("remove")}
                      onClick={() => setInvites(invites.filter((x) => x !== i))}
                    >
                      <X />
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <DialogFooter className="gap-2">
          {step > 1 && (
            <Button
              variant="outline"
              className="h-11"
              onClick={() => setStep(step - 1)}
            >
              {tc("back")}
            </Button>
          )}
          {step < 3 ? (
            <Button
              className="h-11 px-6"
              disabled={
                (step === 1 && !dests.length) || (step === 2 && datesBad)
              }
              onClick={() => setStep(step + 1)}
            >
              {tc("next")}
            </Button>
          ) : (
            <Button
              className="h-11 px-6"
              disabled={create.isPending}
              onClick={submit}
            >
              {create.isPending ? t("creating") : t("create")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
