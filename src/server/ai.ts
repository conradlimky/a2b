/**
 * The assistant endpoint's logic (M9): check the request, take a rate-limit token, build the
 * system prompt and tools, ask the AI provider. Tool calls go back to the browser as proposals.
 */
import { createClient } from "@supabase/supabase-js";
import { systemPrompt, type AiTripContext } from "@/domain/ai/context";
import { AI_TOOLS } from "@/domain/ai/tools";
import { AI_LIMIT, take, type Bucket } from "@/domain/rate-limit";
import type { AiMessage, AiProvider, AiResponse } from "@/providers/ai";

export const MAX_MESSAGES = 20;
export const MAX_MESSAGE_CHARS = 4000;
export const MAX_CONTEXT_CHARS = 200_000;

export interface AiRequest {
  context: AiTripContext;
  messages: AiMessage[];
}

/** A well-formed request, or the reason it isn't. */
export function readAiRequest(body: unknown): AiRequest | string {
  if (!body || typeof body !== "object") return "Expected JSON {context, messages}.";
  const { context, messages } = body as Record<string, unknown>;
  if (!Array.isArray(messages) || !messages.length || messages.length > MAX_MESSAGES) return `Send 1–${MAX_MESSAGES} messages.`;
  for (const m of messages) {
    const ok = m && typeof m === "object" && (m.role === "user" || m.role === "assistant") && typeof m.text === "string" && m.text.length <= MAX_MESSAGE_CHARS;
    if (!ok) return `Each message needs a role and at most ${MAX_MESSAGE_CHARS} characters of text.`;
  }
  if (messages.at(-1).role !== "user") return "The last message must be the traveller's.";
  if (!context || typeof context !== "object" || !Array.isArray((context as AiTripContext).days)) return "Missing trip context.";
  if (JSON.stringify(context).length > MAX_CONTEXT_CHARS) return "Trip context too large.";
  return { context: context as AiTripContext, messages: messages.map((m: AiMessage) => ({ role: m.role, text: m.text })) };
}

export type Limiter = (who: string) => Promise<{ ok: boolean; remaining: number; retryAfter: number }>;

const g = globalThis as unknown as { a2bAiBuckets?: Map<string, Bucket> };
/** In-memory buckets for fixture mode (one server process; resets on restart). */
export const memoryLimiter: Limiter = async (who) => {
  const buckets = (g.a2bAiBuckets ??= new Map());
  const r = take(buckets.get(who), Date.now(), AI_LIMIT);
  buckets.set(who, r.bucket);
  return r;
};

/** Postgres buckets (`take_token`), as the signed-in caller: also proves the session is real. */
export const supabaseLimiter = (url: string, publishableKey: string, bucket: "ai" | "push" = "ai"): Limiter => async (bearer) => {
  const c = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${bearer}` } },
  });
  const { data, error } = await c.rpc("take_token", { p_bucket: bucket });
  if (error) throw new Error("unauthorised");
  const r = data as { ok: boolean; remaining: number; retry_after: number };
  return { ok: r.ok, remaining: r.remaining, retryAfter: r.retry_after };
};

export async function runAssistant(ai: AiProvider, req: AiRequest): Promise<AiResponse> {
  return ai.chat({ system: systemPrompt(req.context), messages: req.messages, tools: AI_TOOLS });
}
