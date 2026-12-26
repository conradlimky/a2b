"use client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import Link from "next/link";
import { auth } from "@/data";
import { PageCard } from "@/design/PageHead";
import { PAGE } from "@/design/places";

/** Landing page for magic links and email confirmations: swaps the `?code=` for a session. */
export function AuthCallback() {
  const t = useTranslations();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    auth()
      .completeRedirect(location.href)
      .then(() => router.replace("/"))
      .catch((e: Error) => setError(e.message));
  }, [router]);
  return (
    <PageCard place={PAGE.signIn}>
      {error ? (
        <div>
          <p role="alert">{t("common.error", { message: error })}</p>
          <Link
            href="/sign-in"
            className="mt-3 inline-block font-semibold text-action hover:underline"
          >
            {t("auth.signIn")}
          </Link>
        </div>
      ) : (
        <p role="status">{t("auth.finishing")}</p>
      )}
    </PageCard>
  );
}
