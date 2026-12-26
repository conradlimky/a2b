/** Light formatting kept inside plain text: **bold**, "- " lists and web links. Pure. */
export type Inline = { text: string; bold?: boolean; href?: string };
export type Block = { list: boolean; lines: Inline[][] };

const MARK = /\*\*(?=\S)([^\n]*?\S)\*\*|https?:\/\/[^\s<>"]+/g;
const BOLD = /\*\*(?=\S)([^\n]*?\S)\*\*/g;
const BULLET = /^\s*[-•] +/;

function inline(line: string): Inline[] {
  const out: Inline[] = [];
  let at = 0;
  for (const m of line.matchAll(MARK)) {
    if (m.index > at) out.push({ text: line.slice(at, m.index) });
    if (m[1] != null) out.push(...inline(m[1]).map((x) => ({ ...x, bold: true })));
    else {
      // a full stop after a link belongs to the sentence, and so does a bracket the link never opened
      let href = m[0];
      while (/[.,;:!?\]*]$/.test(href) || (href.endsWith(")") && href.split(")").length > href.split("(").length)) href = href.slice(0, -1);
      out.push({ text: href, href });
      if (href.length < m[0].length) out.push({ text: m[0].slice(href.length) });
    }
    at = m.index + m[0].length;
  }
  if (at < line.length) out.push({ text: line.slice(at) });
  return out;
}

export function parseRich(text: string): Block[] {
  const blocks: Block[] = [];
  for (const line of text.trim().split("\n")) {
    const list = BULLET.test(line);
    const last = blocks.at(-1);
    const parts = inline(list ? line.replace(BULLET, "") : line);
    if (last && last.list === list) last.lines.push(parts);
    else blocks.push({ list, lines: [parts] });
  }
  return blocks;
}

/** The words without the marks, for maps, calendars and the PDF. */
export const plainText = (text: string) =>
  text
    .split("\n")
    .map((l) => l.replace(BULLET, "• ").replace(BOLD, "$1"))
    .join("\n");

export interface Edit {
  text: string;
  from: number;
  to: number;
}

/** Bold on or off for the selection (or a pair of marks to type between). */
export function toggleBold({ text, from, to }: Edit): Edit {
  while (from < to && /\s/.test(text[from]!)) from++;
  while (to > from && /\s/.test(text[to - 1]!)) to--;
  if (text.slice(from - 2, from) === "**" && text.slice(to, to + 2) === "**")
    return { text: text.slice(0, from - 2) + text.slice(from, to) + text.slice(to + 2), from: from - 2, to: to - 2 };
  if (text.slice(from, to).includes("\n")) return boldLines({ text, from, to });
  return { text: `${text.slice(0, from)}**${text.slice(from, to)}**${text.slice(to)}`, from: from + 2, to: to + 2 };
}

/** A pair of marks only works inside one line, so each line gets its own, after its bullet. */
function boldLines({ text, from, to }: Edit): Edit {
  const lines = text.slice(from, to).split("\n").map((l, i) => {
    const lead = ((i > 0 || from === 0 || text[from - 1] === "\n") && BULLET.exec(l)?.[0]) || /^\s*/.exec(l)![0];
    const words = l.slice(lead.length).trimEnd();
    return { lead, words, plain: words.replace(BOLD, "$1"), tail: l.slice(lead.length + words.length) };
  });
  const on = lines.every((l) => !l.words || l.words === `**${l.plain}**`);
  const body = lines.map((l) => l.lead + (on || !l.plain ? l.plain : `**${l.plain}**`) + l.tail).join("\n");
  return { text: text.slice(0, from) + body + text.slice(to), from, to: from + body.length };
}

/** Bullets on or off for every line the selection touches. */
export function toggleList({ text, from, to }: Edit): Edit {
  const start = from > 0 ? text.lastIndexOf("\n", from - 1) + 1 : 0;
  const next = text.indexOf("\n", to);
  const end = next < 0 ? text.length : next;
  const lines = text.slice(start, end).split("\n");
  const on = lines.every((l) => BULLET.test(l));
  const body = lines.map((l) => (on ? l.replace(BULLET, "") : BULLET.test(l) ? l : `- ${l}`)).join("\n");
  return { text: text.slice(0, start) + body + text.slice(end), from: start + body.length, to: start + body.length };
}
