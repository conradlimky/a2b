/**
 * English-only for now (D12). Client components call `useTranslations` under the provider in
 * src/app/providers.tsx; server components use `serverT`. No next-intl plugin or locale routing
 * yet, which keeps the setup compatible with Cache Components; locales arrive in M12.
 */
import { createTranslator } from "next-intl";
import messages from "../../messages/en.json";

export const LOCALE = "en";
export { messages };
export const serverT = createTranslator({ locale: LOCALE, messages });
/** Notification wording on the server (the digest email). */
export const notificationKindsT = createTranslator({ locale: LOCALE, messages, namespace: "notifications.kinds" });
