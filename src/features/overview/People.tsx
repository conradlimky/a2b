"use client";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { NativeSelect, TextInput } from "@/components/form";
import { Button } from "@/components/ui/button";
import { useInvite, useRemoveMember } from "@/data/hooks";
import type { Member, Role } from "@/domain/types";
import { initials } from "@/features/account/UserMenu";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function People({
  tripId,
  members,
  userId,
  isOwner,
}: {
  tripId: string;
  members: Member[];
  userId: string;
  isOwner: boolean;
}) {
  const t = useTranslations("overview");
  const tn = useTranslations("newTrip");
  const tc = useTranslations("common");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Exclude<Role, "owner">>("editor");
  const invite = useInvite(tripId);
  const remove = useRemoveMember(tripId);
  const onError = (e: Error) =>
    toast.error(tc("error", { message: e.message }));

  return (
    <div className="grid gap-3">
      <ul className="grid gap-2">
        {members.map((m) => (
          <li key={m.id} className="flex items-center gap-3">
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-violet text-[13px] font-bold text-white">
              {initials(m.displayName)}
            </span>
            <span className="grid min-w-0 flex-1">
              <span className="truncate font-semibold">
                {m.displayName}
                {m.userId === userId && (
                  <span className="font-normal text-mute"> ({t("you")})</span>
                )}
              </span>
              <span className="truncate text-[13px] text-mute">
                {t(`roles.${m.role}`)}
                {m.status === "pending" &&
                  ` · ${t("pending")} ${m.inviteEmail ?? ""}`}
              </span>
            </span>
            {isOwner && m.role !== "owner" && (
              <Button
                variant="ghost"
                size="icon-lg"
                aria-label={`${tc("remove")} ${m.displayName}`}
                disabled={remove.isPending}
                onClick={() => remove.mutate(m.id, { onError })}
              >
                <X />
              </Button>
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
            invite.mutate(
              { email, role },
              { onSuccess: () => setEmail(""), onError },
            );
          }}
        >
          <TextInput
            type="email"
            required
            aria-label={tn("inviteEmail")}
            placeholder={tn("inviteEmail")}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-w-48 flex-1"
          />
          <NativeSelect
            aria-label={tn("role")}
            value={role}
            onChange={(e) => setRole(e.target.value as Exclude<Role, "owner">)}
          >
            <option value="editor">{tn("editor")}</option>
            <option value="viewer">{tn("viewer")}</option>
          </NativeSelect>
          <Button type="submit" className="h-11" disabled={invite.isPending}>
            {t("invite")}
          </Button>
        </form>
      )}
      <p className="text-[12.5px] text-mute">{tn("whoHint")}</p>
    </div>
  );
}
