/** Text with light formatting (src/lib/rich.ts). `inline` keeps it one paragraph of words, without links, for rows that are buttons or clipped. */
import { Fragment } from "react";
import { parseRich, type Inline } from "@/lib/rich";

function Words({ parts, links }: { parts: Inline[]; links: boolean }) {
  return parts.map((p, i) => {
    const words = p.bold ? <b className="font-bold">{p.text}</b> : p.text;
    return p.href && links ? (
      <a key={i} href={p.href} target="_blank" rel="noreferrer nofollow" className="break-all font-semibold text-action underline underline-offset-2">{words}</a>
    ) : (
      <Fragment key={i}>{words}</Fragment>
    );
  });
}

export function RichText({ text, inline = false }: { text: string; inline?: boolean }) {
  const blocks = parseRich(text);
  if (inline)
    return blocks.flatMap((b) => b.lines).map((l, i) => (
      <Fragment key={i}>
        {i > 0 && " "}
        <Words parts={l} links={false} />
      </Fragment>
    ));
  return blocks.map((b, i) =>
    b.list ? (
      <ul key={i} className="grid list-disc gap-0.5 pl-5">{b.lines.map((l, j) => <li key={j}><Words parts={l} links /></li>)}</ul>
    ) : (
      <p key={i} className="break-words">{b.lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}<Words parts={l} links /></Fragment>)}</p>
    ),
  );
}
