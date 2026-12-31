"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, Segmented, TextInput } from "@/components/form";
import { Button } from "@/components/ui/button";
import { auth } from "@/data";
import type { AuthUser } from "@/data/types";
import { GroundBar } from "@/design/GroundBar";
import { Toys } from "@/design/PageHead";
import { caseColour, groundStyle, PAGE } from "@/design/places";
import type { Toy } from "@/three/toysScene";

const TOYS: Toy[] = [
  { file: "case", name: "backpack", at: [-3.1, 0.4], size: 1.45, turn: 22, look: { tint: "#1f7fd6", tint2: "#d92a3a" } },
  { file: "goods", name: "parcel", at: [0.1, -1], size: 2.2, turn: -8, look: { tint: "#ff7a3c" } },
  { file: "goods", name: "beanie", at: [0.1, -1, 1.7], size: 1.3, look: { tint: "#ef2f86" } },
  { file: "goods", name: "camera", at: [2.6, -0.2], size: 2, turn: -20, look: { tint: "#0f9d76" } },
  { file: "goods", name: "papers", at: [-0.9, 1.9], size: 1.5, turn: 16, look: { tint: "#d92a3a" } },
  { file: "goods", name: "boots", at: [1.5, 2], size: 1.4, turn: -24, look: { tint: "#7a4be0" } },
];

/** Only same-site paths are allowed as the post-sign-in destination. */
const safeNext = (n: string | null) =>
  n && n.startsWith("/") && !n.startsWith("//") ? n : "/";

/** the local stack catches its emails in Mailpit instead of sending them */
const LOCAL_MAIL = /127\.0\.0\.1|localhost/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");

const NO_USERS: AuthUser[] = [];
const noSubscribe = () => () => {};

function Card({ children }: { children: React.ReactNode }) {
  return (
    <section className="panel p-5">{children}</section>
  );
}

// local accounts live in localStorage, so read them only on the client
const readUsers = () => auth().demoUsers();
const useLocalUsers = () => useSyncExternalStore(noSubscribe, readUsers, () => NO_USERS);

function LocalAccounts({ onDone }: { onDone: () => void }) {
  const t = useTranslations("auth");
  const users = useLocalUsers();
  const known = ["you", "maya", "ken", "priya"];
  if (!users.length) return null;
  return (
    <Card>
      <h2 className="a2b-title text-[20px]">{t("demoTitle")}</h2>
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
                className="flex w-full items-stretch overflow-hidden rounded-2xl border-[2.5px] border-edge bg-surface text-left shadow-[0_3px_0_var(--edge)] transition-transform hover:-translate-y-0.5 hover:bg-pop hover:text-pop-ink active:translate-y-[3px] active:shadow-none"
              >
                {/* a luggage tag: its coloured end with the hole for the strap */}
                <span aria-hidden className="grid w-11 shrink-0 place-items-center border-r-[2.5px] border-edge" style={{ background: caseColour(u.id) }}>
                  <span className="size-4 rounded-full border-[2.5px] border-edge bg-surface" />
                </span>
                <span className="grid px-3 py-2">
                  <b className="text-[17px] font-extrabold">{u.name}</b>
                  <span className="text-[13px] opacity-75">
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
  const others = useLocalUsers().length > 0;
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
          setNotice(`${t("confirmSent", { email })}${LOCAL_MAIL ? ` ${t("localMail")}` : ""}`);
        else onDone();
      } else {
        await auth().sendMagicLink(email, `${location.origin}/auth/callback`);
        if (fixture) onDone();
        else setNotice(`${t("linkSent", { email })}${LOCAL_MAIL ? ` ${t("localMail")}` : ""}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      {fixture ? (
        <h2 className="a2b-title text-[20px]">{t(others ? "localTitle" : "firstTitle")}</h2>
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
    <div className="ground printed relative flex min-h-dvh flex-col overflow-hidden px-[max(5vw,16px)] pt-5 pb-10" style={groundStyle(PAGE.signIn)}>
      <GroundBar home size={56} />
      <div className="mx-auto grid w-full max-w-[1180px] flex-1 items-center gap-x-12 gap-y-6 pt-6 lg:grid-cols-[1.15fr_1fr]">
        <div className="grid lg:gap-4">
          <p className="a2b-title max-w-xl text-[clamp(34px,5vw,64px)]">{t("title")}</p>
          <Toys toys={TOYS} width={7.8} height={5.2} className="relative h-[200px] w-full lg:h-[420px]" />
        </div>
        <main className="grid gap-5">
          {auth().kind === "fixture" && <LocalAccounts onDone={done} />}
          <EmailForm onDone={done} />
        </main>
      </div>
    </div>
  );
}
