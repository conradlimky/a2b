/** @mentions in comments: "@Ken" refers to an active member by display name (longest name wins). */
import type { Member } from "./types";

const named = (members: Member[]) =>
  members.filter((m) => m.status === "active" && m.displayName.trim()).sort((a, b) => b.displayName.length - a.displayName.length);

const boundary = (ch: string | undefined) => ch === undefined || !/[\p{L}\p{N}_]/u.test(ch);

export interface Part {
  text: string;
  memberId?: string;
}

/** Split a comment into plain text and mentions (for highlighting). */
export function mentionParts(body: string, members: Member[]): Part[] {
  const people = named(members);
  const out: Part[] = [];
  let plain = "";
  for (let i = 0; i < body.length; ) {
    if (body[i] === "@" && boundary(body[i - 1])) {
      const m = people.find((p) => body.startsWith(p.displayName, i + 1) && boundary(body[i + 1 + p.displayName.length]));
      if (m) {
        if (plain) out.push({ text: plain });
        plain = "";
        out.push({ text: `@${m.displayName}`, memberId: m.id });
        i += 1 + m.displayName.length;
        continue;
      }
    }
    plain += body[i++];
  }
  if (plain) out.push({ text: plain });
  return out;
}

/** Member ids mentioned in a comment, each once. */
export const findMentions = (body: string, members: Member[]) => [
  ...new Set(mentionParts(body, members).flatMap((p) => (p.memberId ? [p.memberId] : []))),
];

/** The "@que" being typed just before the cursor, if any. */
export function mentionQuery(text: string, cursor: number): { start: number; query: string } | null {
  const before = text.slice(0, cursor);
  const m = /(^|[^\p{L}\p{N}_])@([\p{L}\p{N}_ .'-]{0,30})$/u.exec(before);
  if (!m) return null;
  return { start: cursor - m[2].length - 1, query: m[2] };
}
