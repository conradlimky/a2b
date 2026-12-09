/**
 * The keyless assistant: reads the trip JSON from the system prompt and answers two requests
 * with real tool calls, so diff-and-approve works end to end without a model.
 * - "Fill Sat 9 Jan around existing stops": one stop per free stretch of Plan A (09:00–22:00).
 * - "Propose a Plan B for day 4": an indoor plan of three places near that day's stops.
 */
import { readContext, stopEnd, type AiDay, type AiStop } from "@/domain/ai/context";
import { haversineKm, type LatLng } from "@/lib/geo";
import { fmtHM, parseHM } from "@/lib/time";
import { SUGGESTIONS } from "../places/mock";
import type { AiProvider, AiToolCall } from "./index";

const DAY_START = 9 * 60;
const DAY_END = 22 * 60;
const TRAVEL = 15;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** The day a message talks about: "day 4", "9 Jan", "Jan 9" or "2027-01-09". */
export function findDay(text: string, days: AiDay[]): AiDay | null {
  const n = /\bday\s*(\d{1,3})\b/i.exec(text);
  if (n) return days[Number(n[1]) - 1] ?? null;
  const iso = /\b(\d{4}-\d{2}-\d{2})\b/.exec(text);
  if (iso) return days.find((d) => d.date === iso[1]) ?? null;
  const dm = /\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i.exec(text);
  const md = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})\b/i.exec(text);
  const [d, m] = dm ? [dm[1], dm[2]] : md ? [md[2], md[1]] : [null, null];
  if (!d || !m) return null;
  const mmdd = `${String(MONTHS.indexOf(m.toLowerCase()) + 1).padStart(2, "0")}-${d.padStart(2, "0")}`;
  return days.find((x) => x.date?.slice(5) === mmdd) ?? null;
}

const label = (d: AiDay) => (d.date ? `${d.weekday} ${Number(d.date.slice(8))} ${MONTHS[Number(d.date.slice(5, 7)) - 1][0].toUpperCase()}${MONTHS[Number(d.date.slice(5, 7)) - 1].slice(1)}` : `Day ${d.n}`);
const located = (s: AiStop): s is AiStop & LatLng => s.lat != null && s.lng != null;

/** Free stretches of at least 45 minutes between timed stops, allowing travel each side. */
export function freeStretches(stops: AiStop[]): { from: number; to: number; anchor: AiStop | null }[] {
  const timed = stops.filter((s) => parseHM(s.start) != null).sort((a, b) => parseHM(a.start)! - parseHM(b.start)!);
  const out: { from: number; to: number; anchor: AiStop | null }[] = [];
  let cursor = DAY_START;
  let prev: AiStop | null = null;
  for (const s of timed) {
    const from = cursor + (prev ? TRAVEL : 0);
    const to = parseHM(s.start)! - TRAVEL;
    if (to - from >= 45) out.push({ from, to, anchor: prev ?? s });
    cursor = Math.max(cursor, stopEnd(s)!);
    prev = s;
  }
  if (DAY_END - (cursor + TRAVEL) >= 45) out.push({ from: cursor + TRAVEL, to: DAY_END, anchor: prev });
  return out;
}

/** Already on the trip, even under a longer name ("Dongdaemun Design Plaza (DDP) and night markets"). */
const onTrip = (name: string, taken: Set<string>) => [...taken].some((t) => t.includes(name.toLowerCase()));

function nearest(at: LatLng | null, taken: Set<string>, indoorOnly: boolean, n: number) {
  if (!at) return [];
  return SUGGESTIONS.filter((s) => (!indoorOnly || s.indoor) && !onTrip(s.name, taken) && haversineKm(at, s) < 25)
    .sort((a, b) => haversineKm(at, a) - haversineKm(at, b))
    .slice(0, n);
}

function centre(stops: AiStop[]): LatLng | null {
  const pts = stops.filter(located);
  return pts.length ? { lat: pts.reduce((s, p) => s + p.lat, 0) / pts.length, lng: pts.reduce((s, p) => s + p.lng, 0) / pts.length } : null;
}

const tokens = (s: string) => Math.ceil(s.length / 4);

export const mockAi: AiProvider = {
  id: "mock",
  async chat({ system, messages, tools }) {
    const ctx = readContext(system);
    const last = messages.at(-1)?.text ?? "";
    const can = (name: string) => tools.some((t) => t.name === name);
    const taken = new Set(ctx?.days.flatMap((d) => d.plans.flatMap((p) => p.stops.map((s) => s.name.toLowerCase()))) ?? []);
    const day = ctx ? findDay(last, ctx.days) : null;
    const toolCalls: AiToolCall[] = [];
    let text: string;
    if (!ctx || !day) {
      text = "Which day? Say a date such as “9 Jan” or a day number, and I can fill its free time or propose a Plan B.";
    } else if (/plan\s*b|backup|rain|alternative|indoor/i.test(last) && can("create_plan")) {
      const stops = day.plans.flatMap((p) => p.stops);
      const picks = nearest(centre(stops), taken, true, 3);
      if (picks.length) {
        let t = 10 * 60;
        toolCalls.push({
          tool: "create_plan",
          input: { day: day.n, title: "Indoor backup", stops: picks.map((p) => ({ query: p.name, start: fmtHM((t += 150) - 150), minutes: 120 })) },
        });
        text = `Here's an indoor backup for ${label(day)}: ${picks.map((p) => p.name).join(", ")}. It goes in as a new plan; Plan A stays as it is.`;
      } else text = `I couldn't find indoor places near ${label(day)}'s stops.`;
    } else if (/fill|gap|free|around|add|suggest|more/i.test(last) && can("add_stop")) {
      const planA = day.plans.find((p) => p.label === "A")?.stops ?? [];
      const picked = new Set(taken);
      for (const g of freeStretches(planA)) {
        if (toolCalls.length >= 3) break;
        const [p] = nearest(g.anchor && located(g.anchor) ? g.anchor : centre(planA), picked, false, 1);
        if (!p) continue;
        picked.add(p.name.toLowerCase());
        toolCalls.push({ tool: "add_stop", input: { day: day.n, plan: "A", query: p.name, start: fmtHM(g.from), minutes: Math.min(60, g.to - g.from) } });
      }
      const timed = planA.filter((s) => s.start).map((s) => ({ a: parseHM(s.start)!, z: stopEnd(s)! }));
      const span = timed.length ? `${fmtHM(Math.min(...timed.map((x) => x.a)))}–${fmtHM(Math.max(...timed.map((x) => x.z)))}` : "";
      text = toolCalls.length
        ? `${label(day)} is planned ${span}. I found ${toolCalls.length === 1 ? "one free stretch" : `${toolCalls.length} free stretches`} and suggest ${toolCalls.map((c) => `${c.input.query} at ${c.input.start}`).join(", ")}.`
        : `${label(day)} has no free stretch of 45 minutes or more between 09:00 and 22:00.`;
    } else {
      text = `I can fill ${label(day)}'s free time around its stops, or propose a Plan B for it.`;
    }
    const output = text + JSON.stringify(toolCalls);
    return {
      text,
      toolCalls,
      usage: { inputTokens: tokens(system + JSON.stringify(messages) + JSON.stringify(tools)), outputTokens: tokens(output) },
      model: "mock",
    };
  },
};
