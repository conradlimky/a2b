/** A product's own page: the link, and what its card shows. Pure. */
export interface ProductLink {
  url: string;
  title: string | null;
  /** the shop's picture (https), or a small one of your own (data:) */
  image: string | null;
}

export const MAX_OWN_IMAGE = 150_000;
const OWN_IMAGE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

/** a web page's address, made https; null for anything else (a "javascript:" link from someone's trip file) */
export function webUrl(text: string): string | null {
  const raw = text.trim();
  if (!/^https?:\/\/\S+$/i.test(raw) || raw.length > 2000) return null;
  try {
    const u = new URL(raw);
    if (u.username || u.password || !u.hostname.includes(".")) return null;
    u.protocol = "https:";
    return u.href;
  } catch {
    return null;
  }
}

/** a shop's picture is loaded by everyone who sees the list, so never from a bare number address or a port (a device at home) */
function pictureUrl(text: string): string | null {
  const url = webUrl(text);
  if (!url) return null;
  const { hostname, port } = new URL(url);
  return port || /^\[|^[\d.]+$/.test(hostname) ? null : url;
}

/** what came from a file, a tripmate or a server, checked before it's saved or shown */
export function cleanLink(x: unknown): ProductLink | null {
  if (!x || typeof x !== "object") return null;
  const { url, title, image } = x as Record<string, unknown>;
  const to = typeof url === "string" ? webUrl(url) : null;
  if (!to) return null;
  const own = typeof image === "string" && image.length <= MAX_OWN_IMAGE && OWN_IMAGE.test(image);
  return { url: to, title: typeof title === "string" && title.trim() ? title.trim().slice(0, 300) : null, image: own ? (image as string) : typeof image === "string" ? pictureUrl(image) : null };
}

export const siteOf = (url: string) => new URL(url).hostname.replace(/^(www|m)\./, "");

/** "Santal Cream https://shop.example/1" → the name (if there is one) and the link */
export function splitLink(text: string): { text: string; url: string } | null {
  const raw = /https?:\/\/\S+/i.exec(text)?.[0];
  const url = raw ? webUrl(raw) : null;
  return url ? { text: text.replace(raw!, "").replace(/\s+/g, " ").trim(), url } : null;
}
