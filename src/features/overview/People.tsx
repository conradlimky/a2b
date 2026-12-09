"use client";
import { Crown, Link2, LogOut, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { NativeSelect, TextInput } from "@/components/form";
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
import { useLeaveTrip, useSetRole, useTransferOwnership } from "@/data/collab-hooks";
import { useInvite, useRemoveMember } from "@/data/hooks";
import type { Member, Role } from "@/domain/types";
import { initials } from "@/features/account/UserMenu";
import { personColour } from "@/features/live/live-store";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type Guest = Exclude<Role, "owner">;

function Confirm({ trigger, title, body, action, onConfirm }: {
  trigger: React.ReactNode; title: string; body: string; action: string; onConfirm: () => void;
}) {
  const t = useTranslations("overview");
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{action}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function People({ tripId, members, userId, isOwner }: {
  tripId: string; members: Member[]; userId: string; isOwner: boolean;
}) {
  const t = useTranslations("overview");
  const tn = useTranslations("newTrip");
  const tc = useTranslations("common");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Guest>("editor");
  const invite = useInvite(tripId);
  const remove = useRemoveMember(tripId);
  const setMemberRole = useSetRole(tripId);
  const transfer = useTransferOwnership(tripId);
  const leave = useLeaveTrip(tripId);
  const onError = (e: Error) => toast.error(tc("error", { message: e.message }));
  const mine = members.find((m) => m.userId === userId);

  const copyInvite = async (m: Member) => {
    const url = `${window.location.origin}/invite/${m.inviteToken}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("inviteCopied", { email: m.inviteEmail ?? "" }));
    } catch {
      toast.message(url);
    }
  };

  return (
    <div className="grid gap-3">
      <ul className="grid gap-2">
        {members.map((m) => (
          <li key={m.id} data-member={m.displayName} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span
              aria-hidden
              className="grid size-9 shrink-0 place-items-center rounded-full text-[13px] font-bold text-white"
              style={{ background: m.userId ? personColour(m.userId) : "var(--mute)" }}
            >
              {initials(m.displayName)}
            </span>
            <span className="grid min-w-0 flex-1">
              <span className="truncate font-semibold">
                {m.displayName}
                {m.userId === userId && <span className="font-normal text-mute"> ({t("you")})</span>}
              </span>
              <span className="truncate text-[13px] text-mute">
                {t(`roles.${m.role}`)}
                {m.status === "pending" && ` · ${t("pending")} ${m.inviteEmail ?? ""}`}
              </span>
            </span>
            {isOwner && m.role !== "owner" && (
              <span className="flex items-center gap-1">
                <NativeSelect
                  aria-label={t("roleFor", { name: m.displayName })}
                  value={m.role}
                  className="h-9"
                  onChange={(e) => {
                    const r = e.target.value as Guest;
                    setMemberRole.mutate({ memberId: m.id, role: r }, {
                      onSuccess: () => toast.success(t("roleChanged", { name: m.displayName, role: r })),
                      onError,
                    });
                  }}
                >
                  <option value="editor">{tn("editor")}</option>
                  <option value="viewer">{tn("viewer")}</option>
                </NativeSelect>
                {m.status === "pending" && m.inviteToken && (
                  <Button variant="ghost" size="icon-lg" aria-label={t("copyInvite", { email: m.inviteEmail ?? "" })} onClick={() => copyInvite(m)}>
                    <Link2 />
                  </Button>
                )}
                {m.status === "active" && m.userId && (
                  <Confirm
                    trigger={<Button variant="ghost" size="icon-lg" aria-label={t("makeOwner", { name: m.displayName })}><Crown /></Button>}
                    title={t("makeOwnerTitle", { name: m.displayName })}
                    body={t("makeOwnerBody", { name: m.displayName })}
                    action={t("makeOwnerConfirm")}
                    onConfirm={() => transfer.mutate(m.id, { onSuccess: () => toast.success(t("ownerChanged", { name: m.displayName })), onError })}
                  />
                )}
                <Button variant="ghost" size="icon-lg" aria-label={`${tc("remove")} ${m.displayName}`} disabled={remove.isPending}
                  onClick={() => remove.mutate(m.id, { onError })}>
                  <X />
                </Button>
              </span>
            )}
          </li>
        ))}
      </ul>
      {isOwner && (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!EMAIL.test(email.trim())) return;
            invite.mutate({ email, role }, { onSuccess: () => setEmail(""), onError });
          }}
        >
          <TextInput type="email" required aria-label={tn("inviteEmailLabel")} placeholder={tn("inviteEmail")} value={email}
            onChange={(e) => setEmail(e.target.value)} className="min-w-48 flex-1" />
          <NativeSelect aria-label={tn("role")} value={role} onChange={(e) => setRole(e.target.value as Guest)}>
            <option value="editor">{tn("editor")}</option>
            <option value="viewer">{tn("viewer")}</option>
          </NativeSelect>
          <Button type="submit" className="h-11" disabled={invite.isPending}>
            {t("invite")}
          </Button>
        </form>
      )}
      <p className="text-[12.5px] text-mute">{isOwner ? t("inviteHint") : tn("whoHint")}</p>
      {mine && mine.role !== "owner" && (
        <Confirm
          trigger={<Button variant="outline" className="h-11 w-fit"><LogOut /> {t("leave")}</Button>}
          title={t("leaveTitle")}
          body={t("leaveBody")}
          action={t("leave")}
          onConfirm={() => leave.mutate(undefined, { onSuccess: () => { toast.success(t("left")); router.push("/"); }, onError })}
        />
      )}
    </div>
  );
}
