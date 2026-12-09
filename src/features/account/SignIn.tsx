"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, Segmented, TextInput } from "@/components/form";
import { Button } from "@/components/ui/button";
import { auth } from "@/data";
import { cn } from "@/lib/utils";
import type { AuthUser } from "@/data/types";
import { SnowCap } from "@/design/SnowCap";
import { SkyBand } from "./SkyBand";
import { initials } from "./UserMenu";

/** Only same-site paths are allowed as the post-sign-in destination. */
const safeNext = (n: string | null) =>
  n && n.startsWith("/") && !n.startsWith("//") ? n : "/";

const NO_USERS: AuthUser[] = [];
const noSubscribe = () => () => {};

function Card({ children }: { children: React.ReactNode }) {
  return (
    <section className="relative rounded-[14px] border border-line bg-surface p-5">
      {children}
    </section>
  );
}

function DemoAccounts({ onDone }: { onDone: () => void }) {
  const t = useTranslations("auth");
  // local accounts live in localStorage, so read them only on the client
  const users = useSyncExternalStore(
    noSubscribe,
    () => auth().demoUsers(),
    () => NO_USERS,
  );
  const known = ["you", "maya", "ken", "priya"];
  return (
    <Card>
      <SnowCap seed="demo-accounts" />
      <h2 className="a2b-title text-[20px]">{t("demoTitle")}</h2>
      <p className="mt-1 text-[13.5px] text-mute">{t("demoHint")}</p>
      <ul className="mt-3 grid gap-2">
        {users.map((u) => {
          const key = u.email.split("@")[0];
          return (
            <li key={u.id}>
              <button
                type="button"
                onClick={async () => {
                  await auth().signInWithPassword(u.email, "");
                  onDone();
                }}
                className="flex w-full items-center gap-3 rounded-lg border border-line px-3 py-2.5 text-left hover:border-action"
              >
                <span aria-hidden className="grid size-9 place-items-center rounded-full bg-violet text-[13px] font-bold text-white">
                  {initials(u.name)}
                </span>
                <span className="grid">
                  <b className="font-semibold">{u.name}</b>
                  <span className="text-[13px] text-mute">
                    {known.includes(key) && u.email.endsWith("@a2b.test")
                      ? t(`demo.${key}`)
                      : `${t("demo.other")} · ${u.email}`}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

type Mode = "signIn" | "signUp" | "magicLink";

function EmailForm({ onDone }: { onDone: () => void }) {
  const t = useTranslations("auth");
  const fixture = auth().kind === "fixture";
  const [mode, setMode] = useState<Mode>(fixture ? "signUp" : "signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      if (mode === "signIn") {
        await auth().signInWithPassword(email, password);
        onDone();
      } else if (mode === "signUp") {
        const r = await auth().signUp(email, password, name);
        if (r.confirmEmail)
          setNotice(`${t("confirmSent", { email })} ${t("localMail")}`);
        else onDone();
      } else {
        await auth().sendMagicLink(email, `${location.origin}/auth/callback`);
        if (fixture) onDone();
        else setNotice(`${t("linkSent", { email })} ${t("localMail")}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <SnowCap seed="email-form" />
      {fixture ? (
        <>
          <h2 className="a2b-title text-[20px]">{t("localTitle")}</h2>
          <p className="mt-1 text-[13.5px] text-mute">{t("localHint")}</p>
        </>
      ) : (
        <Segmented<Mode>
          label={t("signIn")}
          value={mode}
          onChange={setMode}
          options={[
            { value: "signIn", label: t("signIn") },
            { value: "signUp", label: t("signUp") },
            { value: "magicLink", label: t("magicLink") },
          ]}
        />
      )}
      <form onSubmit={submit} className="mt-4 grid gap-3">
        {mode === "signUp" && (
          <Field label={t("name")}>
            {(id) => (
              <TextInput
                id={id}
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            )}
          </Field>
        )}
        <Field label={t("email")}>
          {(id) => (
            <TextInput
              id={id}
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </Field>
        {!fixture && mode !== "magicLink" && (
          <Field
            label={t("password")}
            hint={mode === "signUp" ? t("passwordHint") : undefined}
          >
            {(id, hintId) => (
              <TextInput
                id={id}
                type="password"
                required
                minLength={mode === "signUp" ? 8 : undefined}
                aria-describedby={hintId}
                autoComplete={
                  mode === "signUp" ? "new-password" : "current-password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
          </Field>
        )}
        <Button type="submit" disabled={busy} className="h-11 text-[15px]">
          {fixture ? t("create") : t(mode)}
        </Button>
        {notice && (
          <p role="status" className="rounded-lg bg-sunk p-3 text-[13.5px]">
            {notice}
          </p>
        )}
      </form>
    </Card>
  );
}

export function SignIn() {
  const t = useTranslations("auth");
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const done = () => router.replace(next);
  return (
    <>
      <SkyBand seed="sign-in" home>
        <p className="a2b-title mt-6 max-w-xl text-[clamp(28px,4vw,44px)] leading-[1.05] text-white [text-shadow:0_2px_18px_#0006]">
          {t("title")}
        </p>
      </SkyBand>
      <main
        className={cn(
          "mx-auto grid w-full gap-7 px-[max(5vw,16px)] pt-8 pb-16",
          auth().kind === "fixture"
            ? "max-w-[880px] md:grid-cols-2"
            : "max-w-[440px]",
        )}
      >
        {auth().kind === "fixture" && <DemoAccounts onDone={done} />}
        <EmailForm onDone={done} />
      </main>
    </>
  );
}
