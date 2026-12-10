/** Records pushes instead of sending them (tests, and servers with no VAPID keys). */
import type { PushMessage, PushSender, PushTarget } from "./types";

export interface MockPushSender extends PushSender {
  sent: { to: PushTarget; m: PushMessage }[];
}

/** Endpoints containing "gone" behave like expired subscriptions. */
export function mockPushSender(): MockPushSender {
  const sent: MockPushSender["sent"] = [];
  return {
    name: "mock",
    sent,
    async send(to, m) {
      if (to.endpoint.includes("gone")) return "gone";
      sent.push({ to, m });
      return "sent";
    },
  };
}
