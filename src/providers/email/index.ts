export { findDateTimes, mockEmailParser, type EmailParser, type ParsedReservation } from "./parser";
export { SAMPLE_EMAILS, SAMPLE_FLIGHT, SAMPLE_HOTEL, type SampleEmail } from "./samples";
import { SAMPLE_EMAILS, type SampleEmail } from "./samples";

export interface EmailSender {
  readonly id: string;
  send(msg: { to: string; subject: string; text: string }): Promise<{ id: string }>;
}

/**
 * A mailbox to pull confirmations from (Gmail behind NEXT_PUBLIC_GMAIL_IMPORT). Only the mock
 * exists: Gmail needs a Google Cloud OAuth app, which waits for the owner's OK.
 */
export interface MailboxSource {
  readonly id: string;
  recentConfirmations(): Promise<SampleEmail[]>;
}

export const mockMailbox: MailboxSource = {
  id: "mock",
  async recentConfirmations() {
    return SAMPLE_EMAILS;
  },
};

/** Keeps sent mail in memory (tests) and logs it; local Supabase auth mail goes to Mailpit. */
export const sentMail: { to: string; subject: string; text: string }[] = [];
export const mockEmailSender: EmailSender = {
  id: "mock",
  async send(msg) {
    sentMail.push(msg);
    return { id: `mock-${sentMail.length}` };
  },
};
