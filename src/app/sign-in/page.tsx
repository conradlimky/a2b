import type { Metadata } from "next";
import { Suspense } from "react";
import { SignIn } from "@/features/account/SignIn";

export const metadata: Metadata = { title: "Sign in" };

// SignIn reads ?next=, which is request data under Cache Components
export default function SignInPage() {
  return (
    <Suspense>
      <SignIn />
    </Suspense>
  );
}
