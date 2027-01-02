/**
 * Reads the preview a product page publishes for chat apps (Open Graph): its title and picture,
 * nothing else, once, when someone pastes the link. The address comes from outside, so only public
 * https pages are opened: the machine actually connected to is checked, at every redirect.
 */
import { lookup } from "node:dns";
import { get } from "node:https";
import type { IncomingMessage } from "node:http";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";
import { cleanLink, webUrl } from "@/domain/product-link";
import type { Preview } from "@/providers/preview";

const MAX_BYTES = 1_500_000;
const TIMEOUT_MS = 8000;
const MAX_HOPS = 4;

const closed = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3]] as const)
  closed.addSubnet(net, bits, "ipv4");
// inside 2000::/3: tunnels that can carry a private IPv4 address, and documentation
for (const [net, bits] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20]] as const) closed.addSubnet(net, bits, "ipv6");
const open6 = new BlockList();
open6.addSubnet("2000::", 3, "ipv6");

/** on the public internet, not this machine, its network or a cloud's own services */
export function isPublic(ip: string): boolean {
  const v = isIP(ip);
  return v === 4 ? !closed.check(ip, "ipv4") : v === 6 && open6.check(ip, "ipv6") && !closed.check(ip, "ipv6");
}

/** used for the connection itself, so the name can't point somewhere else a moment later */
const publicLookup: LookupFunction = (host, options, done) =>
  lookup(host, { ...options, all: true }, (e, found) => {
    if (e) return done(e, "", 0);
    if (!found.length || found.some((a) => !isPublic(a.address))) return done(new Error("not a public address"), "", 0);
    if (options.all) done(null, found);
    else done(null, found[0].address, found[0].family);
  });

/** the page's address if it may be opened */
export function openable(text: string): URL | null {
  const href = webUrl(text);
  if (!href) return null;
  const u = new URL(href);
  // an address written as a number never goes through `publicLookup`
  return u.port || isIP(u.hostname.replace(/^\[|\]$/g, "")) ? null : u;
}

const HTML = /^(text\/html|application\/xhtml\+xml)/i;
type Got = { next: string } | { body: Buffer; type: string } | null;

/** `type` = what the page may be; `whole` = read past the head too */
function load(url: URL, signal: AbortSignal, type = HTML, whole = false): Promise<Got> {
  return new Promise((ok, no) => {
    const req = get(url, { lookup: publicLookup, signal, agent: false, headers: { "user-agent": "Mozilla/5.0 (compatible; LinkPreview/1.0)", accept: type === HTML ? "text/html" : "application/json", "accept-language": "en,ko;q=0.8,ja;q=0.7" } }, (res: IncomingMessage) => {
      const status = res.statusCode ?? 0;
      const sent = res.headers["content-type"] ?? "";
      if (status >= 300 && status < 400 && res.headers.location) {
        res.destroy();
        return ok({ next: res.headers.location });
      }
      if (status !== 200 || !type.test(sent)) {
        res.destroy();
        return ok(null);
      }
      const packed = res.headers["content-encoding"];
      const unpack = packed === "gzip" ? createGunzip() : packed === "br" ? createBrotliDecompress() : packed === "deflate" ? createInflate() : null;
      const page = unpack ? res.pipe(unpack) : res;
      const parts: Buffer[] = [];
      let size = 0;
      const finish = () => {
        res.destroy();
        ok({ body: Buffer.concat(parts), type: sent });
      };
      page.on("data", (d: Buffer) => {
        parts.push(d);
        size += d.length;
        // everything we want is in the head
        if (size > MAX_BYTES || (!whole && d.includes("</head>"))) finish();
      });
      page.on("end", finish);
      page.on("error", no);
      res.on("error", no);
    });
    req.on("error", no);
  });
}

const ENTITY = new Map([["amp", "&"], ["lt", "<"], ["gt", ">"], ["quot", '"'], ["apos", "'"], ["nbsp", " "]]);
export const decode = (s: string) =>
  s.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w+));/gi, (all, dec, hex, name) => {
    if (name) return ENTITY.get(name.toLowerCase()) ?? all;
    const n = dec ? Number(dec) : parseInt(hex, 16);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
  });

/** the title and picture a page's head gives for previews */
export function readHead(html: string, at: URL): Preview | null {
  const meta = new Map<string, string>();
  for (const [tag] of html.matchAll(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const a = Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)].map((m) => [m[1].toLowerCase(), decode(m[2] ?? m[3] ?? m[4] ?? "").trim()]));
    const key = (a.property ?? a.name ?? "").toLowerCase();
    if (a.content && !meta.has(key)) meta.set(key, a.content);
  }
  const title = meta.get("og:title") ?? meta.get("twitter:title") ?? decode(/<title[^>]*>([^<]*)/i.exec(html)?.[1] ?? "");
  const picture = meta.get("og:image:secure_url") ?? meta.get("og:image") ?? meta.get("twitter:image");
  const image = picture && URL.canParse(picture, at.href) ? new URL(picture, at.href).href : null;
  const clean = cleanLink({ url: at.href, title: title.replace(/\s+/g, " "), image: image?.startsWith("data:") ? null : image });
  return clean && (clean.title || clean.image) ? { title: clean.title, image: clean.image } : null;
}

function textOf(body: Buffer, type: string): string {
  const said = /charset=["']?([\w-]+)/i.exec(type)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(body.subarray(0, 4096).toString("latin1"))?.[1] ?? "utf-8";
  try {
    return new TextDecoder(said).decode(body);
  } catch {
    return body.toString("utf8");
  }
}

async function follow(text: string, signal: AbortSignal, type?: RegExp, whole?: boolean): Promise<{ text: string; url: URL } | null> {
  let url = openable(text);
  for (let hop = 0; url && hop <= MAX_HOPS; hop++) {
    const got = await load(url, signal, type, whole);
    if (!got) return null;
    if ("body" in got) return { text: textOf(got.body, got.type), url };
    url = URL.canParse(got.next, url.href) ? openable(new URL(got.next, url.href).href) : null;
  }
  return null;
}

/** a whole public page (up to MAX_BYTES), with the same checks; throws when it can't be reached */
export const readPublic = (text: string, signal: AbortSignal, type?: RegExp) => follow(text, signal, type, true);

export async function linkPreview(text: string): Promise<Preview | null> {
  // refused, too slow, not public: no preview
  const page = await follow(text, AbortSignal.timeout(TIMEOUT_MS)).catch(() => null);
  return page && readHead(page.text, page.url);
}
