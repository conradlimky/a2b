import type { Metadata } from "next";
import { Suspense } from "react";
import { AcceptInvite } from "@/features/collab/AcceptInvite";

export const metadata: Metadata = { title: "Invitation" };

export default function InvitePage({ params }: PageProps<"/invite/[token]">) {
  return <Suspense>{params.then(({ token }) => <AcceptInvite token={token} />)}</Suspense>;
}
