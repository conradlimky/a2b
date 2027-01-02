/**
 * A product link's title and picture (D116). POST {url} → {title, image}, or 404 when the page
 * gives none. For our own pages only, and signed-in people when there are accounts.
 */
import { linkPreview } from "@/server/link-preview";
import { ownPagesOnly } from "@/server/own-pages";

/** 20 links at once, then one every 3 s */
const refuse = ownPagesOnly({ capacity: 20, perSecond: 1 / 3 });

export async function POST(request: Request) {
  const no = await refuse(request);
  if (no) return no;
  const body = (await request.json().catch(() => null)) as { url?: unknown } | null;
  const found = typeof body?.url === "string" ? await linkPreview(body.url) : null;
  return found ? Response.json(found) : Response.json({ error: "no preview" }, { status: 404 });
}
