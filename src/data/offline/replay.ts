/** Sending the outbox, oldest first. Pure apart from the callbacks, so it is unit-tested. */
import type { Call, OutboxEntry } from "./db";
import { isNetworkError } from "./network";

export interface ReplayResult {
  sent: OutboxEntry[];
  /** refused by the backend (not a connection problem): dropped, and the person is told */
  refused: { entry: OutboxEntry; error: unknown }[];
  /** the connection went again: the rest waits */
  stopped: boolean;
}

export async function replayEntries(
  entries: OutboxEntry[],
  run: (c: Call) => Promise<unknown>,
  remove: (e: OutboxEntry) => Promise<void>,
): Promise<ReplayResult> {
  const out: ReplayResult = { sent: [], refused: [], stopped: false };
  for (const entry of [...entries].sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0))) {
    try {
      for (const c of entry.calls) await run(c);
      out.sent.push(entry);
    } catch (error) {
      if (isNetworkError(error)) {
        out.stopped = true;
        break;
      }
      out.refused.push({ entry, error });
    }
    await remove(entry);
  }
  return out;
}
