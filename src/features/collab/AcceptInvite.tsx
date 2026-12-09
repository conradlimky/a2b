"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAcceptInvite, useInvitePreview } from "@/data/collab-hooks";
import { useSession } from "@/data/hooks";
import { LogoMark } from "@/design/Logo";

/** /invite/<token>: who invited you to what; join with one click when signed in as the invitee. */
export function AcceptInvite({ token }: { token: string }) {
  const t = useTranslations("invite");
  const router = useRouter();
  const s = useSession();
  const user = s.status === "ready" ? s.user : null;
  const preview = useInvitePreview(token);
  const accept = useAcceptInvite();
  const inv = preview.data;
  const wrongUser = !!(user && inv && user.email.toLowerCase() !== inv.email.toLowerCase());
  const next = `/invite/${token}`;

  return (
    <main className="grid min-h-dvh place-items-center bg-bg p-6">
      <div className="grid w-full max-w-md gap-4 rounded-2xl border border-line bg-surface p-6 text-center">
        <div className="mx-auto"><LogoMark size={44} /></div>
        {preview.isPending || s.status === "loading" ? (
          <p className="text-mute">…</p>
        ) : !inv ? (
          <>
            <p className="text-[16px]">{t("gone")}</p>
            <Link href="/" className="font-semibold text-action hover:underline">{t("back")}</Link>
          </>
        ) : (
          <>
            <h1 className="a2b-title text-[26px]">{t("title")}</h1>
            <p className="text-[16px]">{t("body", { owner: inv.owner, title: inv.title, role: inv.role })}</p>
            <p className="text-[13.5px] text-mute">{t("forEmail", { email: inv.email })}</p>
            {!user ? (
              <Button asChild className="h-11">
                <Link href={`/sign-in?next=${encodeURIComponent(next)}`}>{t("signInFirst")}</Link>
              </Button>
            ) : wrongUser ? (
              <p role="alert" className="rounded-lg bg-warnbg p-3 text-[14px] font-semibold text-warn">
                {t("wrongUser", { email: user.email, invited: inv.email })}
              </p>
            ) : (
              <Button
                className="h-11"
                disabled={accept.isPending}
                onClick={() =>
                  accept.mutate(token, {
                    onSuccess: (tripId) => {
                      toast.success(t("joined"));
                      router.push(`/trips/${tripId}`);
                    },
                    onError: (e) => toast.error(e.message),
                  })
                }
              >
                {t("accept")}
              </Button>
            )}
          </>
        )}
      </div>
    </main>
  );
}
