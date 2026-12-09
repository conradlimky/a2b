import type { ReservationType } from "@/domain/types";

/** A reservation pulled out of a confirmation email, before the user reviews it. */
export interface ParsedReservation {
  type: ReservationType;
  title: string;
  confirmationNo: string | null;
  flightNo: string | null;
  /** local wall-clock "YYYY-MM-DDTHH:mm" */
  startAt: string | null;
  endAt: string | null;
  confidence: number;
}

export interface EmailParser {
  readonly id: string;
  parse(text: string): Promise<ParsedReservation[]>;
}

export interface EmailSender {
  readonly id: string;
  send(msg: { to: string; subject: string; text: string }): Promise<{ id: string }>;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function findDateTimes(text: string): string[] {
  const out: string[] = [];
  const iso = /(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/g;
  for (const m of text.matchAll(iso)) out.push(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`);
  const human = /(\d{1,2}) (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* (\d{4})[^\d]{1,12}(\d{1,2}):(\d{2})/gi;
  for (const m of text.matchAll(human)) {
    const mo = String(MONTHS.indexOf(m[2].toLowerCase()) + 1).padStart(2, "0");
    out.push(`${m[3]}-${mo}-${m[1].padStart(2, "0")}T${m[4].padStart(2, "0")}:${m[5]}`);
  }
  return out;
}

/** Heuristic parser for common flight and hotel confirmations. The real one uses Claude (M9). */
export const mockEmailParser: EmailParser = {
  id: "mock",
  async parse(text) {
    const flight = /\b([A-Z]{2}|[A-Z]\d|\d[A-Z])[- ]?(\d{2,4})\b/.exec(text);
    // label is case-insensitive by hand; the code itself must be upper-case letters/digits
    const conf = /(?:[Cc]onfirmation|[Bb]ooking|[Rr]eservation|PNR)(?:\s+(?:[Nn]umber|[Nn]o\.?|[Cc]ode|[Rr]eference|[Rr]ef\.?))?\s*[:#]?\s*([A-Z0-9]{5,8})\b/.exec(text);
    const times = findDateTimes(text);
    const hotel = /check[- ]?in/i.test(text);
    if (!flight && !hotel) return [];
    const flightNo = flight && !hotel ? `${flight[1]}${flight[2]}` : null;
    return [{
      type: hotel ? "lodging" : "flight",
      title: hotel ? "Hotel stay" : `Flight ${flightNo}`,
      confirmationNo: conf?.[1] ?? null,
      flightNo,
      startAt: times[0] ?? null,
      endAt: times[1] ?? null,
      confidence: times.length ? 0.6 : 0.3,
    }];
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
