"use client";
/** Calls the assistant route and keeps the dev token meter. */
import { create } from "zustand";
import { auth } from "@/data";
import { currentUid } from "@/data/hooks";
import type { AiTripContext } from "@/domain/ai/context";
import type { AiMessage, AiResponse } from "@/providers/ai";

export type AskResult =
  | ({ kind: "ok"; remaining: number } & AiResponse)
  | { kind: "limited"; retryAfter: number }
  | { kind: "error"; message: string };

export async function askAssistant(context: AiTripContext, messages: AiMessage[]): Promise<AskResult> {
  const token = await auth().accessToken().catch(() => null);
  const res = await fetch("/api/ai", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-a2b-client": currentUid() ?? "anon",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ context, messages }),
  }).catch(() => null);
  if (!res) return { kind: "error", message: "offline" };
  const body = await res.json().catch(() => ({}));
  if (res.status === 429) return { kind: "limited", retryAfter: Number(body.retryAfter) || 30 };
  if (!res.ok) return { kind: "error", message: String(body.error ?? res.statusText) };
  useAiMeter.getState().add(body as AiResponse);
  return { kind: "ok", ...(body as AiResponse & { remaining: number }) };
}

/** USD per million tokens [input, output], for the dev meter's estimate. */
const PRICES: Record<string, [number, number]> = {
  "claude-opus-5-5": [4, 20],
  "claude-sonnet-5-5": [2, 10],
  "claude-haiku-5-5": [0.1, 0.5],
};

interface Meter {
  calls: number;
  input: number;
  output: number;
  model: string | null;
  usd: number;
  add(r: Pick<AiResponse, "usage" | "model">): void;
}

/** Tokens used in this tab since it opened (dev aid; the real bill is in the provider's console). */
export const useAiMeter = create<Meter>((set) => ({
  calls: 0,
  input: 0,
  output: 0,
  model: null,
  usd: 0,
  add: ({ usage, model }) =>
    set((s) => {
      const [pi, po] = PRICES[model] ?? [0, 0];
      return {
        calls: s.calls + 1,
        input: s.input + usage.inputTokens,
        output: s.output + usage.outputTokens,
        model,
        usd: s.usd + (usage.inputTokens * pi + usage.outputTokens * po) / 1e6,
      };
    }),
}));
