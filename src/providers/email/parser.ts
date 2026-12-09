import type { ReservationType } from "@/domain/types";
import { airport } from "@/lib/airports";

/** A reservation pulled out of a confirmation email, before the user reviews it. */
export interface ParsedReservation {
  type: ReservationType;
  title: string;
  confirmationNo: string | null;
  flightNo: string | null;
  providerName: string | null;
  /** local wall-clock "YYYY-MM-DDTHH:mm" */
  startAt: string | null;
  endAt: string | null;
  /** IANA zones when the email names places we know (airport codes) */
  startTz: string | null;
  endTz: string | null;
  fromCode: string | null;
  toCode: string | null;
  address: string | null;
  /** 0–1: how much of the booking the parser could read */
  confidence: number;
}

export interface EmailParser {
  readonly id: string;
  parse(text: string, subject?: string): Promise<ParsedReservation[]>;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Every date-time in the text, in order, as "YYYY-MM-DDTHH:mm". */
export function findDateTimes(text: string): string[] {
  const out: { at: number; v: string }[] = [];
  for (const m of text.matchAll(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/g))
    out.push({ at: m.index, v: `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}` });
  const human = /(\d{1,2}) (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* (\d{4})[^\d\n]{1,12}(\d{1,2}):(\d{2})/gi;
  for (const m of text.matchAll(human)) {
    const mo = String(MONTHS.indexOf(m[2].toLowerCase()) + 1).padStart(2, "0");
    out.push({ at: m.index, v: `${m[3]}-${mo}-${m[1].padStart(2, "0")}T${m[4].padStart(2, "0")}:${m[5]}` });
  }
  return out.sort((a, b) => a.at - b.at).map((x) => x.v);
}

const line = (text: string, label: RegExp) => {
  const m = new RegExp(`^\\s*(?:${label.source})\\s*:\\s*(.+)$`, "im").exec(text);
  return m ? m[1].trim() : null;
};

/** Heuristic parser for common flight and hotel confirmations (the mock; a Claude one can replace it). */
export const mockEmailParser: EmailParser = {
  id: "mock",
  async parse(text, subject = "") {
    const all = `${subject}\n${text}`;
    const hotel = /check[- ]?in/i.test(all);
    // a flight number: two-character airline code, optional dash or space, 2–4 digits
    const flight = hotel ? null : /\b([A-Z]{2}|[A-Z]\d|\d[A-Z])[- ]?(\d{2,4})\b/.exec(all);
    if (!flight && !hotel) return [];
    const conf = /(?:[Cc]onfirmation|[Bb]ooking|[Rr]eservation|PNR)(?:\s+(?:[Nn]umber|[Nn]o\.?|[Cc]ode|[Rr]eference|[Rr]ef\.?))?\s*[:#]?\s*([A-Z0-9]{5,8})\b/.exec(all);
    const times = findDateTimes(text);
    const codes = [...text.matchAll(/\(([A-Z]{3})\)/g)].map((m) => m[1]);
    if (hotel) {
      const name = text.split("\n").map((l) => l.trim()).find((l) => /\b(hotel|inn|hostel|resort|stay|suites?)\b/i.test(l) && !/:/.test(l) && !/confirmed/i.test(l));
      return [{
        type: "lodging",
        title: name ?? "Hotel stay",
        confirmationNo: conf?.[1] ?? null,
        flightNo: null,
        providerName: name ?? null,
        startAt: times[0] ?? null,
        endAt: times[1] ?? null,
        startTz: null,
        endTz: null,
        fromCode: null,
        toCode: null,
        address: line(text, /address/i),
        confidence: times.length >= 2 ? 0.8 : times.length ? 0.5 : 0.3,
      }];
    }
    const flightNo = `${flight![1]}${flight![2]}`;
    const fromCode = codes[0] ?? null;
    const toCode = codes[1] ?? null;
    const from = airport(fromCode);
    const to = airport(toCode);
    const title = `${flight![1]}-${flight![2]}` + (from && to ? ` ${from.city} to ${to.city}` : "");
    return [{
      type: "flight",
      title,
      confirmationNo: conf?.[1] ?? null,
      flightNo,
      providerName: null,
      startAt: times[0] ?? null,
      endAt: times[1] ?? null,
      startTz: from?.zone ?? null,
      endTz: to?.zone ?? null,
      fromCode,
      toCode,
      address: null,
      confidence: Math.min(1, 0.3 + (times.length ? 0.3 : 0) + (fromCode && toCode ? 0.2 : 0) + (conf ? 0.1 : 0)),
    }];
  },
};
