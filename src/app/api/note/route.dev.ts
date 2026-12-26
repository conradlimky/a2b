/**
 * Development only (next.config.ts only reads *.dev.ts routes then): saves notes sent from the
 * page into notes/new/. Only this computer may write them, and only from the app's own page.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

export async function POST(req: Request) {
  const host = req.headers.get("host") ?? "";
  const no = (status: number) => new Response(null, { status });
  if (process.env.NODE_ENV !== "development" || !LOCAL.test(host) || req.headers.get("origin") !== `http://${host}` || req.headers.get("content-type") !== "application/json") return no(403);
  const { png, text, state } = (await req.json()) as Record<string, unknown>;
  if (typeof png !== "string" || typeof text !== "string" || typeof state !== "string" || !text.trim() || png.length > 40e6) return no(400);
  const d = new Date();
  const name = new Date(+d - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 23).replace("T", "_").replace(/[:.]/g, "-");
  const inbox = path.join(process.cwd(), "notes", "new");
  await mkdir(inbox, { recursive: true });
  // the picture goes first: whoever is listening wakes up when the .md appears
  await writeFile(path.join(inbox, `${name}.png`), Buffer.from(png.replace(/^data:image\/png;base64,/, ""), "base64"));
  await writeFile(path.join(inbox, `${name}.md`), `# Note ${name}\n\n${text}\n\n## Where\n\n- Screenshot: ${name}.png\n${state}\n`);
  return no(204);
}
