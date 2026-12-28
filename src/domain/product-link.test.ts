import { describe, expect, it } from "vitest";
import { cleanLink, siteOf, splitLink, webUrl } from "./product-link";

describe("product links", () => {
  it.each(["javascript:alert(1)", "data:text/html,x", "file:///etc/passwd", "https://me:pw@shop.example/", "https://localhost/", "shop.example/1", ""])("%s isn't a web page", (x) => expect(webUrl(x)).toBeNull());
  it("are kept as https", () => {
    expect(webUrl(" http://shop.example/1?a=2 ")).toBe("https://shop.example/1?a=2");
    expect(siteOf("https://www.shop.example/1")).toBe("shop.example");
  });
  it("from a file or a tripmate keep only a safe address and a picture", () => {
    expect(cleanLink({ url: "javascript:alert(1)", title: "x", image: null })).toBeNull();
    expect(cleanLink({ url: "https://shop.example/1", title: " Cream ", image: "data:image/svg+xml;base64,AAAA" })).toEqual({ url: "https://shop.example/1", title: "Cream", image: null });
    expect(cleanLink({ url: "https://shop.example/1", title: 3, image: "data:image/jpeg;base64,AAAA" })).toEqual({ url: "https://shop.example/1", title: null, image: "data:image/jpeg;base64,AAAA" });
  });
  it.each(["https://192.168.1.1/reboot", "https://[fd00::1]/x.jpg", "https://nas.example:5001/x.jpg"])("never load a picture from %s", (image) => {
    expect(cleanLink({ url: "https://shop.example/1", title: null, image })?.image).toBeNull();
  });
  it("come apart from the name typed with them", () => {
    expect(splitLink("Santal Cream https://shop.example/1")).toEqual({ text: "Santal Cream", url: "https://shop.example/1" });
    expect(splitLink("https://shop.example/1")).toEqual({ text: "", url: "https://shop.example/1" });
    expect(splitLink("2 Sheet masks, 3000")).toBeNull();
  });
});
