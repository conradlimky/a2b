/**
 * Searches a brand's own shop for a thing on the shopping list (D137): Shopify shops through the
 * feed their search box uses, Cafe24 shops (Korea) through their search page. At most three
 * requests, to an address from our own list, when someone types a name.
 */
import { cleanLink, type ProductLink } from "@/domain/product-link";
import { sizeOf, splitBrand, wordsOf } from "@/providers/products/brands";
import { decode, readPublic } from "./link-preview";

const TIMEOUT_MS = 9000;

/** Korean shops name most things in Korean only */
const KOREAN: Record<string, string> = {
  toner: "토너", serum: "세럼", ampoule: "앰플", essence: "에센스", cream: "크림", lotion: "로션", sunscreen: "선크림", sunblock: "선크림", sun: "선", cleanser: "클렌저", cleansing: "클렌징", foam: "폼", oil: "오일", balm: "밤", mask: "마스크", pad: "패드", pads: "패드", mist: "미스트", soap: "비누",
  tint: "틴트", lipstick: "립스틱", lip: "립", cushion: "쿠션", palette: "팔레트", mascara: "마스카라", blush: "블러셔", shampoo: "샴푸", body: "바디", hand: "핸드", eye: "아이", perfume: "퍼퓸", sachet: "사쉐", candle: "캔들", diffuser: "디퓨저",
  dokdo: "독도", birch: "자작나무", juice: "수분", moisturizing: "수분", moisturising: "수분", mugwort: "쑥", soybean: "약콩", collagen: "콜라겐", ceramide: "세라마이드", vitamin: "비타", green: "그린", onion: "어니언", hyaluronic: "히알루론산", reedle: "리들", shot: "샷", juicy: "쥬시", lasting: "래스팅",
  bag: "백", backpack: "백팩", wallet: "지갑", cap: "볼캡", hat: "모자", beanie: "비니", scarf: "머플러", muffler: "머플러", tee: "티셔츠", tshirt: "티셔츠", shirt: "셔츠", hoodie: "후드", sweatshirt: "맨투맨", cardigan: "가디건", knit: "니트", jacket: "자켓", coat: "코트", pants: "팬츠", jeans: "데님", skirt: "스커트", dress: "원피스", socks: "양말", cherry: "체리",
};

const SET = /세트|기획|키트|듀오|\b(set|kit|duo|bundle)\b|1\s?[&+]\s?1|\s\+\s/i;

/** the best few whose name holds most of the words, in English or Korean; then single things before sets, then the size asked for, then the shop's own order */
export function bestMatches(found: ProductLink[], words: string[], size: string | null = null): ProductLink[] {
  const need = Math.ceil(words.length * 0.6);
  const seen = new Set<string>();
  return found
    .map((p) => {
      const title = (p.title ?? "").toLowerCase();
      const nice = (size && title.replace(/\s/g, "").includes(size) ? 1 : 0) + (SET.test(title) ? 0 : 2);
      return { p, nice, hits: words.filter((w) => title.includes(w) || (KOREAN[w] && title.includes(KOREAN[w]))).length };
    })
    .filter(({ p, hits }) => hits >= need && !seen.has(p.url) && seen.add(p.url))
    .sort((a, b) => b.hits - a.hits || b.nice - a.nice)
    .slice(0, 3)
    .map(({ p }) => p);
}

const at = (path: string, host: string) => (URL.canParse(path, `https://${host}`) ? new URL(path, `https://${host}`) : null);

export function readShopify(json: string, host: string): ProductLink[] {
  let products: unknown;
  try {
    products = JSON.parse(json)?.resources?.results?.products;
  } catch {
    return [];
  }
  return (Array.isArray(products) ? products : []).flatMap((p) => {
    const url = p?.title && p.url ? at(String(p.url), host) : null;
    if (!url || url.hostname !== host) return [];
    const image = typeof p.image === "string" ? (at(p.image, host)?.href ?? null) : null;
    return cleanLink({ url: url.origin + url.pathname, title: p.title, image }) ?? [];
  });
}

/** the result list every Cafe24 design keeps: one "anchorBoxId_<number>" block a product */
export function readCafe24(html: string, host: string): ProductLink[] {
  const from = html.indexOf("xans-search-result");
  if (from < 0) return [];
  return html
    .slice(from)
    .split(/id="anchorBoxId_(?=\d)/)
    .slice(1, 41)
    .flatMap((block) => {
      const id = /^\d+/.exec(block)![0];
      const body = block.slice(0, 12_000);
      const clean = (s: string) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").replace(/^\s*(상품명|Product)\s*:\s*/i, "").replace(/\s*(상품\s?(요약|색상)|자체\s?상품코드|자세히 보기|KRW [\d,]+).*$/, "").trim();
      const picture = [...body.matchAll(/<img\b[^>]*>/gi)].map(([tag]) => ({ src: /(?:\/\/|https:\/\/)[^"'\s]+\/web\/product\/(?:big|medium|small|tiny)\/[^"'\s]+/i.exec(tag)?.[0], alt: /\balt="([^"]*)"/i.exec(tag)?.[1] })).find((x) => x.src);
      const links = [...body.matchAll(/<a\b[^>]*href="[^"]*\/product\/[^"]*"[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => clean(m[1]));
      const slug = /href="\/product\/([^/"?]+)\/\d+\//i.exec(body)?.[1];
      // the name's own link, else the picture's text, else the address
      let title = links.find((t) => t.length > 2) ?? clean(picture?.alt ?? "");
      if (!title && slug) try { title = decodeURIComponent(slug).replace(/-/g, " "); } catch { /* not an address we can read */ }
      const image = picture?.src ? (at(picture.src, host)?.href ?? null) : null;
      return title ? (cleanLink({ url: `https://${host}/product/detail.html?product_no=${id}`, title, image }) ?? []) : [];
    });
}

export async function findProducts(text: string): Promise<ProductLink[]> {
  const said = splitBrand(text);
  if (!said) return [];
  const { host, shop } = said.brand;
  const words = wordsOf(said.rest);
  const korean = words.map((w) => KOREAN[w] ?? w);
  const last = words.findLast((w) => KOREAN[w]);
  const asks = shop === "shopify" ? [words.join(" "), words.slice(0, 2).join(" ")] : [korean.join(" "), words.join(" "), last ? KOREAN[last] : words[0]];
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  for (const q of new Set(asks)) {
    const url = shop === "shopify" ? `https://${host}/search/suggest.json?q=${encodeURIComponent(q)}&resources%5Btype%5D=product&resources%5Blimit%5D=10` : `https://${host}/product/search.html?keyword=${encodeURIComponent(q)}`;
    const page = await readPublic(url, signal, shop === "shopify" ? /^application\/json/i : undefined).catch(() => null);
    if (!page) return [];
    const best = bestMatches(shop === "shopify" ? readShopify(page.text, host) : readCafe24(page.text, host), words, sizeOf(said.rest));
    if (best.length) return best;
  }
  return [];
}
