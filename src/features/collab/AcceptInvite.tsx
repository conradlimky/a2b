"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAcceptInvite, useInvitePreview } from "@/data/collab-hooks";
import { useSession } from "@/data/hooks";
import { LogoMark } from "@/design/Logo";
import { PageCard } from "@/design/PageHead";
import { PAGE } from "@/design/places";
import type { Toy } from "@/three/toysScene";

const TOYS: Toy[] = [
  { file: "case", name: "backpack", at: [-1.7, 0], size: 1.1, turn: 20, look: { tint: "#1f7fd6", tint2: "#ffc629" } },
  { file: "goods", name: "ticket", at: [0.4, 1], size: 1.5, turn: -12, look: { tint: "#ff7a3c" } },
  { file: "goods", name: "gift", at: [2, 0], size: 1.5, turn: 14, look: { tint: "#5a43cf" } },
];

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
    <PageCard place={PAGE.invite} toys={TOYS}>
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
    </PageCard>
  );
}
