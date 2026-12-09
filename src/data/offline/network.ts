/** Telling "no connection" apart from a real refusal (RLS, validation). */
export class OfflineError extends Error {
  constructor() {
    super("No connection");
    this.name = "OfflineError";
  }
}

const NETWORK = /failed to fetch|networkerror|network request failed|load failed|fetch failed|no connection|err_internet_disconnected/i;

export function isNetworkError(e: unknown): boolean {
  if (e instanceof OfflineError) return true;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const msg = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : "";
  return NETWORK.test(msg);
}

export const isOnline = () => typeof navigator === "undefined" || navigator.onLine !== false;
