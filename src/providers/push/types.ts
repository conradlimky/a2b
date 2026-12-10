/**
 * Web push (M21, D96). A subscription is what the browser's push service gave us; the sender
 * encrypts a message for it and posts it there. Server only: the private VAPID key never ships.
 */
export interface PushTarget {
  endpoint: string;
  /** browser keys (base64url) */
  p256dh: string;
  auth: string;
}

export interface PushMessage {
  title: string;
  body: string;
  /** opened when the notification is clicked (same origin) */
  url: string;
  /** notifications with one tag replace each other on the device */
  tag?: string;
}

/** "gone": the subscription expired or was revoked (404/410): forget it. */
export type PushResult = "sent" | "gone" | "failed";

export interface PushSender {
  readonly name: string;
  send(to: PushTarget, m: PushMessage): Promise<PushResult>;
}
