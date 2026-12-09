/** Trailing-edge debounce with cancel; `flush` runs a pending call now. */
export function debounce<A extends unknown[]>(fn: (...args: A) => void, ms: number) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let last: A | null = null;
  const run = () => {
    timer = null;
    if (last) fn(...last);
    last = null;
  };
  const call = (...args: A) => {
    last = args;
    if (timer) clearTimeout(timer);
    timer = setTimeout(run, ms);
  };
  call.cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    last = null;
  };
  call.flush = () => {
    if (timer) clearTimeout(timer);
    run();
  };
  return call;
}

export const SEARCH_DEBOUNCE_MS = 250;

/** One search session: a fresh token per session, ended when a place is picked (Google bills per session). */
export function newSessionToken() {
  return crypto.randomUUID();
}
