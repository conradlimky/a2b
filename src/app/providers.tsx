"use client";
import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { pingPeers } from "@/features/live/live-store";
import { LOCALE, messages } from "@/i18n";

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
        // any saved write tells the people on the trip at once (see TripLive)
        mutationCache: new MutationCache({ onSuccess: pingPeers }),
      }),
  );
  return (
    // dates in A2B are calendar dates or wall-clock times in a named zone; formatting passes the zone explicitly
    <NextIntlClientProvider locale={LOCALE} messages={messages} timeZone="UTC">
      <QueryClientProvider client={client}>
        <TooltipProvider delayDuration={300}>
          {children}
          <Toaster position="bottom-center" />
        </TooltipProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>
  );
}
