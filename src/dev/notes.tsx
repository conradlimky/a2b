/** Development only: the backtick key photographs the page and opens a small window to say what's wrong. */
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Button } from "@/components/ui/button";
import { capture } from "./capture";

const errors: string[] = [];
const log = (x: unknown) => {
  errors.push(`${new Date().toLocaleTimeString()} ${x instanceof Error ? (x.stack ?? x.message) : String(x)}`.slice(0, 600));
  if (errors.length > 10) errors.shift();
};

const state = () =>
  [
    `- Page: ${location.pathname}`,
    `- Section: ${document.querySelector('[role=tab][aria-selected=true]')?.textContent ?? "none"}`,
    `- Window: ${innerWidth} × ${innerHeight} at ${devicePixelRatio}x, ${document.documentElement.dataset.theme}`,
    `- Browser: ${navigator.userAgent}`,
    "",
    "## Errors",
    "",
    errors.length ? `\`\`\`\n${errors.join("\n")}\n\`\`\`` : "None",
  ].join("\n");

function Note({ shot, where, onClose }: { shot: string; where: string; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [how, setHow] = useState<"" | "sending" | "failed">("");
  useEffect(() => box.current?.showModal(), []);
  const send = async () => {
    if (!text.trim() || how === "sending") return;
    setHow("sending");
    try {
      const r = await fetch("/api/note", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ png: shot, text: text.trim(), state: where }) });
      if (!r.ok) throw new Error(`Note refused: ${r.status}`);
      onClose();
    } catch (e) {
      log(e);
      setHow("failed");
    }
  };
  return (
    <dialog ref={box} aria-label="Note" onClose={onClose} className="panel pointer-events-auto m-auto w-[min(440px,92vw)] bg-surface p-4 text-ink backdrop:bg-black/50">
      <form className="grid gap-3" onSubmit={(e) => (e.preventDefault(), void send())}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={shot} alt="" className="max-h-56 w-full rounded-xl border-2 border-line object-contain" />
        <textarea
          aria-label="Note"
          autoFocus
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && void send()}
          className="w-full rounded-2xl border-2 border-line bg-surface p-3 outline-none focus-visible:border-edge"
        />
        {how === "failed" && <p role="alert">Not saved</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!text.trim() || how === "sending"}>Send</Button>
        </div>
      </form>
    </dialog>
  );
}

function Notes() {
  const [note, setNote] = useState<{ shot: string; where: string } | null>(null);
  const taking = useRef(false);
  useEffect(() => {
    const onError = (e: ErrorEvent) => log(e.error ?? e.message);
    const onReject = (e: PromiseRejectionEvent) => log(e.reason);
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Backquote" || e.metaKey || e.ctrlKey || e.altKey || e.repeat || taking.current) return;
      if ((e.target as HTMLElement).closest?.("input:not([type=range],[type=radio],[type=checkbox]),textarea,[contenteditable]")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      taking.current = true;
      const where = state();
      capture().then(
        (shot) => setNote({ shot, where }),
        (err) => (log(err), (taking.current = false)),
      );
    };
    addEventListener("error", onError);
    addEventListener("unhandledrejection", onReject);
    addEventListener("keydown", onKey, true);
    return () => {
      removeEventListener("error", onError);
      removeEventListener("unhandledrejection", onReject);
      removeEventListener("keydown", onKey, true);
    };
  }, []);
  return note && <Note {...note} onClose={() => ((taking.current = false), setNote(null))} />;
}

if (!document.getElementById("dev")) {
  const spot = document.createElement("div");
  spot.id = "dev";
  const root = document.createElement("div");
  spot.append(root);
  document.body.append(spot);
  // an open drawer or dialog must not pull the focus back or close when the note is used
  for (const k of ["focusin", "focusout", "pointerdown", "keydown"]) spot.addEventListener(k, (e) => e.stopPropagation());
  createRoot(root).render(<Notes />);
}
