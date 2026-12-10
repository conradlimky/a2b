/** Real web push through the browsers' push services, signed with our VAPID keys (`web-push`). */
import { sendNotification, WebPushError } from "web-push";
import type { PushSender } from "./types";

export interface Vapid {
  /** "mailto:…" or the app's https address: push services contact it about problems */
  subject: string;
  publicKey: string;
  privateKey: string;
}

export function webPushSender(vapid: Vapid): PushSender {
  return {
    name: "web-push",
    async send(to, m) {
      try {
        await sendNotification(
          { endpoint: to.endpoint, keys: { p256dh: to.p256dh, auth: to.auth } },
          JSON.stringify(m),
          { vapidDetails: vapid, TTL: 24 * 3600, urgency: "normal" },
        );
        return "sent";
      } catch (e) {
        if (e instanceof WebPushError && (e.statusCode === 404 || e.statusCode === 410)) return "gone";
        return "failed";
      }
    },
  };
}
