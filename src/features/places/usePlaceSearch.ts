"use client";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LatLng } from "@/lib/geo";
import type { AutocompleteRequest } from "@/providers/places/types";
import { providers } from "@/providers/registry";
import { debounce, newSessionToken, SEARCH_DEBOUNCE_MS } from "./debounce";
import { parsePlaceInput } from "./parse";

/**
 * Place search for a text box: debounced autocomplete (250 ms), one session token per search
 * session (renewed by `endSession` after a pick), and instant link / "lat, lng" parsing.
 * `within` undefined = the region isn't known yet, so the search waits for it.
 */
export function usePlaceSearch(text: string, bias: LatLng | null, within: AutocompleteRequest["within"]) {
  const [q, setQ] = useState("");
  const token = useRef<string | null>(null);
  const update = useMemo(() => debounce((v: string) => setQ(v), SEARCH_DEBOUNCE_MS), []);
  useEffect(() => {
    update(text.trim());
    return () => update.cancel();
  }, [text, update]);

  const parsed = useMemo(() => parsePlaceInput(text), [text]);
  // a link with a name but no coordinates is looked up by name
  const query = !text.trim() ? "" : parsed?.kind === "link" && !parsed.location && parsed.name ? parsed.name : parsed ? "" : q;
  const results = useQuery({
    queryKey: ["places", "autocomplete", query, bias?.lat.toFixed(2), bias?.lng.toFixed(2), within],
    queryFn: () => providers().places.autocomplete({ query, bias, within, sessionToken: (token.current ??= newSessionToken()) }),
    enabled: query.length >= 2 && within !== undefined,
    // what was found is remembered by the provider; an empty answer may only have been a bad connection
    staleTime: 0,
    retry: false,
  });
  return {
    parsed,
    suggestions: query.length >= 2 ? (results.data ?? []) : [],
    loading: query.length >= 2 && (results.isFetching || within === undefined),
    /** the search couldn't be reached, which isn't "nothing found" */
    failed: query.length >= 2 && results.isError && !results.isFetching,
    retry: () => void results.refetch(),
    pending: text.trim() !== q && !parsed,
    /** details for a picked suggestion, closing the session */
    async pick(providerPlaceId: string) {
      const d = await providers().places.details(providerPlaceId, token.current ?? undefined);
      token.current = null;
      return d;
    },
  };
}
