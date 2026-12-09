/** Token bucket (D13). Postgres runs the same rule in `take_token`; this one serves fixture mode. */
export interface Bucket {
  tokens: number;
  /** ms */
  at: number;
}

export interface Limit {
  capacity: number;
  perSecond: number;
}

/** The AI assistant: 10 requests in a burst, then one every 30 s (as `take_token('ai')`). */
export const AI_LIMIT: Limit = { capacity: 10, perSecond: 1 / 30 };

export interface Take {
  bucket: Bucket;
  ok: boolean;
  remaining: number;
  /** seconds until the next token when refused */
  retryAfter: number;
}

export function take(b: Bucket | undefined, now: number, l: Limit): Take {
  const tokens = Math.min(l.capacity, b ? b.tokens + ((now - b.at) / 1000) * l.perSecond : l.capacity);
  if (tokens < 1) return { bucket: { tokens, at: now }, ok: false, remaining: 0, retryAfter: Math.ceil((1 - tokens) / l.perSecond) };
  return { bucket: { tokens: tokens - 1, at: now }, ok: true, remaining: Math.floor(tokens - 1), retryAfter: 0 };
}
