/** Product pages for a thing's name, from its brand's own shop (D137). POST {text} → up to 3 of {url, title, image}. */
import { ownPagesOnly } from "@/server/own-pages";
import { findProducts } from "@/server/product-search";

/** 20 names at once, then one every 3 s */
const refuse = ownPagesOnly({ capacity: 20, perSecond: 1 / 3 });

export async function POST(request: Request) {
  const no = await refuse(request);
  if (no) return no;
  const body = (await request.json().catch(() => null)) as { text?: unknown } | null;
  return Response.json(typeof body?.text === "string" ? await findProducts(body.text.slice(0, 120)) : []);
}
