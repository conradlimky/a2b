"use client";
import { SkipLink } from "@/components/SkipLink";
import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { Suspense, useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QUEUED } from "@/data/hooks";
import { pingPeers } from "@/features/live/live-store";
import { nudgePush } from "@/features/notifications/push-client";
import { OfflineBanner } from "@/features/offline/OfflineBanner";
import { OfflineSync } from "@/features/offline/OfflineSync";
import { LOCALE, messages } from "@/i18n";

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        // "always": with no connection the query still runs and falls back to the device copy,
        // and a write goes to the outbox (src/data/offline) instead of waiting paused
        defaultOptions: { queries: { staleTime: 30_000, retry: 1, networkMode: "always" }, mutations: { networkMode: "always" } },
        // any saved write tells the people on the trip at once (see TripLive)
        // (not for changes waiting in the outbox: those ping when they're sent)
        // a saved change tells the people looking at the trip, and may notify someone by push
        mutationCache: new MutationCache({ onSuccess: (data) => void (data !== QUEUED && (pingPeers(), nudgePush())) }),
      }),
  );
  return (
    // dates in A2B are calendar dates or wall-clock times in a named zone; formatting passes the zone explicitly
    <NextIntlClientProvider locale={LOCALE} messages={messages} timeZone="UTC">
      <QueryClientProvider client={client}>
        <TooltipProvider delayDuration={300}>
          {/* reads the pathname: inside Suspense so pages with dynamic params still prerender */}
          <Suspense fallback={null}>
            <OfflineSync />
          </Suspense>
          <SkipLink />
          <OfflineBanner />
          {children}
          {/* on a phone, above the Plan/Map button */}
          <Toaster position="bottom-center" mobileOffset={{ bottom: 84 }} />
        </TooltipProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>
  );
}
