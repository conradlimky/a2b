"use client";
import { LogOut, Settings } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { auth } from "@/data";
import { useSession } from "@/data/hooks";

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

/** Avatar button on the sky band: name, settings, sign out. */
export function UserMenu() {
  const t = useTranslations("auth");
  const s = useSession();
  const router = useRouter();
  if (s.status !== "ready" || !s.user) return null;
  const u = s.user;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("account")}
        className="grid size-10 place-items-center rounded-full border-2 border-white/70 bg-white/15 text-[14px] font-bold text-white outline-none hover:bg-white/25 focus-visible:ring-3 focus-visible:ring-white/60"
      >
        {initials(u.name)}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuLabel className="grid">
          <span className="font-semibold">{u.name}</span>
          <span className="text-[12.5px] font-normal text-mute">{u.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Settings /> {t("settings")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={async () => {
            await auth().signOut();
            router.replace("/sign-in");
          }}
        >
          <LogOut /> {t("signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
