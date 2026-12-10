/**
 * Web push in the browser (M21, D96): turn it on (permission → service worker → push service →
 * save the subscription), off, send a test, and nudge the server after a change that may notify
 * someone. Push needs the Supabase backend, the public VAPID key and a production build (the
 * service worker).
 */
import { auth, repository } from "@/data/index";

export type PushState = "unsupported" | "notConfigured" | "blocked" | "off" | "on";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
export const pushConfigured = () =>
  !!KEY && process.env.NEXT_PUBLIC_DATA_SOURCE === "supabase" && process.env.NODE_ENV === "production";

const supported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** base64url → bytes, for `applicationServerKey` */
export function keyBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const b64 = (b64url + "=".repeat((4 - (b64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration() {
  return (await navigator.serviceWorker.getRegistration("/")) ?? navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
}

async function current(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration("/");
  return reg ? reg.pushManager.getSubscription() : null;
}

/** The Permissions API first: headless Chromium reports `Notification.permission` "denied" even when granted. */
async function permission(): Promise<NotificationPermission> {
  const q = await navigator.permissions?.query({ name: "notifications" }).catch(() => null);
  if (q) return q.state === "prompt" ? "default" : q.state;
  return Notification.permission;
}

export async function pushState(): Promise<PushState> {
  if (!supported()) return "unsupported";
  if (!pushConfigured()) return "notConfigured";
  const p = await permission();
  if (p === "denied") return "blocked";
  return (await current()) && p === "granted" ? "on" : "off";
}

export async function turnPushOn(): Promise<PushState> {
  if (!supported() || !pushConfigured()) return pushState();
  if ((await Notification.requestPermission()) !== "granted") return "blocked";
  await registration();
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY) }));
  const k = sub.toJSON().keys ?? {};
  if (!k.p256dh || !k.auth) throw new Error("The browser gave no push keys.");
  await repository().savePushSubscription({ endpoint: sub.endpoint, p256dh: k.p256dh, auth: k.auth, userAgent: navigator.userAgent.slice(0, 300) });
  return "on";
}

export async function turnPushOff(): Promise<PushState> {
  const sub = await current();
  if (sub) {
    await repository().deletePushSubscription(sub.endpoint);
    await sub.unsubscribe();
  }
  return pushState();
}

async function post(body: object) {
  const token = await auth().accessToken().catch(() => null);
  if (!token) throw new Error("Sign in first.");
  const res = await fetch("/api/push", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? res.statusText);
  return json as { sent: number; failed: number };
}

export const sendTestPush = () => post({ test: true });

let timer: ReturnType<typeof setTimeout> | undefined;
/** After a saved change: ask the server to push what's pending (debounced; errors are ignored). */
export function nudgePush() {
  if (!pushConfigured()) return;
  clearTimeout(timer);
  timer = setTimeout(() => void post({}).catch(() => {}), 2500);
}
