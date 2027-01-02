// @vitest-environment node
import { describe, expect, it } from "vitest";
import { bestMatches, findProducts, readCafe24, readShopify } from "./product-search";

const shopify = (products: unknown[]) => JSON.stringify({ resources: { results: { products } } });
const block = (id: number, inner: string) => `<li id="anchorBoxId_${id}" class="xans-record-">${inner}</li>`;

describe("reading a shop's answer", () => {
  it("Shopify: the page without its tracking, and a picture", () =>
    expect(readShopify(shopify([{ title: "Santal Cream", url: "/products/santal?_pos=1&_psq=x", image: "//cdn.shopify.com/a.jpg" }]), "shop.example")).toEqual([{ title: "Santal Cream", url: "https://shop.example/products/santal", image: "https://cdn.shopify.com/a.jpg" }]));
  it("Shopify: nothing that leads to another site, and no crash on anything else", () => {
    expect(readShopify(shopify([{ title: "x", url: "https://evil.example/p" }, { title: "y", url: "javascript:alert(1)" }, null]), "shop.example")).toEqual([]);
    expect(readShopify("<html>", "shop.example")).toEqual([]);
    expect(readShopify("null", "shop.example")).toEqual([]);
  });
  it("Cafe24: only what's in the results, with the name from its link, picture or address", () => {
    const html = `${block(1, '<a href="/product/old/1/">Recently seen</a>')}<div class="xans-element- xans-search xans-search-result">${block(22, '<a href="/product/a/22/"><img src="//shop.example/web/product/medium/1.jpg" alt=""></a><a href="/product/a/22/"><span>상품명</span> : <b>독도 토너 200ml</b></a>')}${block(23, '<a href="/product/b/23/"><img alt="독도 &amp; 크림" src="//shop.example/web/product/big/2.jpg"></a>')}${block(24, '<a href="/product/lip-balm/24/category/1/"></a>')}</div>`;
    expect(readCafe24(html, "shop.example")).toEqual([
      { title: "독도 토너 200ml", url: "https://shop.example/product/detail.html?product_no=22", image: "https://shop.example/web/product/medium/1.jpg" },
      { title: "독도 & 크림", url: "https://shop.example/product/detail.html?product_no=23", image: "https://shop.example/web/product/big/2.jpg" },
      { title: "lip balm", url: "https://shop.example/product/detail.html?product_no=24", image: null },
    ]);
    expect(readCafe24("<p>no results</p>", "shop.example")).toEqual([]);
  });
});

describe("which ones are suggested", () => {
  const p = (title: string) => ({ title, url: `https://shop.example/${encodeURIComponent(title)}`, image: null });
  const titles = (names: string[], words: string[], size?: string) => bestMatches(names.map(p), words, size).map((x) => x.title);
  it("English words match Korean names, and near misses are left out", () => expect(titles(["독도 토너", "독도 로션", "자작나무 토너"], ["dokdo", "toner"])).toEqual(["독도 토너"]));
  it("the size asked for first, single things before sets, three at most", () => {
    expect(titles(["토너 세트", "토너 500ml", "토너 200ml"], ["toner"], "200ml")).toEqual(["토너 200ml", "토너 500ml", "토너 세트"]);
    expect(titles(["a toner", "b toner", "c toner", "d toner"], ["toner"])).toHaveLength(3);
  });
  it("without a brand nobody is asked", () => expect(findProducts("Gloves")).resolves.toEqual([]));
});
