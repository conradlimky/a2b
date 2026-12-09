import type { Metadata } from "next";
import { Skeleton } from "@/components/ui/skeleton";
import { RequireAuth } from "@/features/account/RequireAuth";
import { Settings } from "@/features/account/Settings";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <RequireAuth fallback={<Skeleton className="m-6 h-96" />}>
      <Settings />
    </RequireAuth>
  );
}
