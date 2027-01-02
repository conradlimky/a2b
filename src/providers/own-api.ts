/** Asks one of our own server's routes, as the signed-in person; null if it refuses or can't be reached. */
export async function postOwn<T>(path: string, body: unknown): Promise<T | null> {
  try {
    const { auth } = await import("@/data");
    const token = await auth().accessToken().catch(() => null);
    const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) }, body: JSON.stringify(body), signal: AbortSignal.timeout(12_000) });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}
