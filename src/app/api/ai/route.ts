/**
 * Trip assistant (M9). POST {context, messages} → {text, toolCalls, usage, model, remaining}.
 * Rate limited per person: Postgres token bucket with Supabase (bearer token required), an
 * in-memory one in fixture mode. Keys stay on the server; nothing is written here.
 */
import { providers } from "@/providers/registry";
import { memoryLimiter, readAiRequest, runAssistant, supabaseLimiter } from "@/server/ai";

export async function POST(request: Request) {
  const ai = providers().ai;
  const supabase = process.env.NEXT_PUBLIC_DATA_SOURCE === "supabase";
  // a paid model must sit behind real sign-in, or this route is an open proxy
  if (ai.id !== "mock" && !supabase) return Response.json({ error: "The AI provider needs the Supabase backend (sign-in)." }, { status: 503 });

  let who: string;
  let limit = memoryLimiter;
  if (supabase) {
    const bearer = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!bearer || !url || !key) return Response.json({ error: "Sign in to use the assistant." }, { status: 401 });
    who = bearer;
    limit = supabaseLimiter(url, key);
  } else {
    who = (request.headers.get("x-a2b-client") ?? "anon").slice(0, 64);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Expected JSON." }, { status: 400 });
  }
  const req = readAiRequest(body);
  if (typeof req === "string") return Response.json({ error: req }, { status: 400 });

  let gate;
  try {
    gate = await limit(who);
  } catch {
    return Response.json({ error: "Sign in to use the assistant." }, { status: 401 });
  }
  if (!gate.ok)
    return Response.json({ error: "rate_limited", retryAfter: gate.retryAfter }, { status: 429, headers: { "retry-after": String(gate.retryAfter) } });

  try {
    const res = await runAssistant(ai, req);
    return Response.json({ ...res, remaining: gate.remaining });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "The assistant failed." }, { status: 502 });
  }
}
