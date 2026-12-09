/**
 * The assistant's tools (JSON Schema for the model) and a strict check of each call's input:
 * model output is untrusted, so anything malformed is dropped with a reason.
 */
import type { AiTool, AiToolCall } from "@/providers/ai";

const day = { type: "integer", minimum: 1, description: "Day number, from 1" };
const time = { type: "string", pattern: "^([01]\\d|2[0-3]):[0-5]\\d$", description: "Local start time, HH:MM" };
const minutes = { type: "integer", minimum: 5, maximum: 720, description: "How long to stay, in minutes" };
const query = { type: "string", minLength: 2, maxLength: 120, description: "Place name as a map search would find it" };
const ref = { type: "string", pattern: "^s\\d+$", description: "A stop ref from the trip JSON, e.g. s12" };
const obj = (properties: Record<string, unknown>, required: string[]) => ({ type: "object", properties, required, additionalProperties: false });

export const AI_TOOLS: AiTool[] = [
  {
    name: "add_stop",
    description: "Propose adding a place to a day's plan (Plan A unless `plan` is given), at a time if given.",
    inputSchema: obj({ day, plan: { type: "string", pattern: "^[A-Z]$" }, query, start: time, minutes, note: { type: "string", maxLength: 300 } }, ["day", "query"]),
  },
  {
    name: "create_plan",
    description: "Propose an alternative plan for a day (Plan B, C…), e.g. for rain, with its stops in order.",
    inputSchema: obj(
      { day, title: { type: "string", maxLength: 60 }, stops: { type: "array", minItems: 1, maxItems: 8, items: obj({ query, start: time, minutes }, ["query"]) } },
      ["day", "title", "stops"],
    ),
  },
  {
    name: "move_stop",
    description: "Propose moving an existing stop to another day (Plan A unless `plan` is given).",
    inputSchema: obj({ stop: ref, day, plan: { type: "string", pattern: "^[A-Z]$" } }, ["stop", "day"]),
  },
  {
    name: "remove_stop",
    description: "Propose removing an existing stop.",
    inputSchema: obj({ stop: ref }, ["stop"]),
  },
  {
    name: "set_time",
    description: "Propose a new start time (and optionally length) for an existing stop.",
    inputSchema: obj({ stop: ref, start: time, minutes }, ["stop", "start"]),
  },
];

export interface StopInput {
  query: string;
  start: string | null;
  minutes: number | null;
}

export type CheckedCall =
  | { tool: "add_stop"; day: number; plan: string; stop: StopInput; note: string }
  | { tool: "create_plan"; day: number; title: string; stops: StopInput[] }
  | { tool: "move_stop"; stop: string; day: number; plan: string }
  | { tool: "remove_stop"; stop: string }
  | { tool: "set_time"; stop: string; start: string; minutes: number | null };

const isInt = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
const isStr = (v: unknown, max = 300): v is string => typeof v === "string" && v.trim().length > 0 && v.length <= max;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const optTime = (v: unknown) => (v == null ? null : typeof v === "string" && TIME.test(v) ? v : undefined);
const optMin = (v: unknown) => (v == null ? null : isInt(v, 5, 720) ? v : undefined);
const optPlan = (v: unknown) => (v == null ? "A" : typeof v === "string" && /^[A-Z]$/.test(v) ? v : undefined);

function stopInput(v: unknown): StopInput | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const start = optTime(o.start);
  const minutes = optMin(o.minutes);
  if (!isStr(o.query, 120) || start === undefined || minutes === undefined) return null;
  return { query: o.query.trim(), start, minutes };
}

/** A well-formed call, or null. */
export function checkCall(c: AiToolCall): CheckedCall | null {
  const i = c.input ?? {};
  switch (c.tool) {
    case "add_stop": {
      const stop = stopInput(i);
      const plan = optPlan(i.plan);
      if (!stop || !isInt(i.day, 1, 400) || !plan) return null;
      return { tool: "add_stop", day: i.day, plan, stop, note: typeof i.note === "string" ? i.note.slice(0, 300) : "" };
    }
    case "create_plan": {
      const stops = Array.isArray(i.stops) ? i.stops.slice(0, 8).map(stopInput) : [];
      if (!isInt(i.day, 1, 400) || !stops.length || stops.some((s) => !s)) return null;
      return { tool: "create_plan", day: i.day, title: typeof i.title === "string" ? i.title.slice(0, 60) : "", stops: stops as StopInput[] };
    }
    case "move_stop": {
      const plan = optPlan(i.plan);
      if (!isStr(i.stop, 12) || !isInt(i.day, 1, 400) || !plan) return null;
      return { tool: "move_stop", stop: i.stop, day: i.day, plan };
    }
    case "remove_stop":
      return isStr(i.stop, 12) ? { tool: "remove_stop", stop: i.stop } : null;
    case "set_time": {
      const minutes = optMin(i.minutes);
      if (!isStr(i.stop, 12) || typeof i.start !== "string" || !TIME.test(i.start) || minutes === undefined) return null;
      return { tool: "set_time", stop: i.stop, start: i.start, minutes };
    }
    default:
      return null;
  }
}
