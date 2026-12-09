import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicJournalView } from "@/features/journal/PublicJournalView";

export const metadata: Metadata = { title: "Journal", robots: { index: false, follow: false } };

// No sign-in: the token is the permission (entries, photos and routes only).
export default function Page({ params }: PageProps<"/j/[token]">) {
  return <Suspense fallback={null}>{params.then(({ token }) => <PublicJournalView token={token} />)}</Suspense>;
}
