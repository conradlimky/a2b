import { cleanLink, type ProductLink } from "@/domain/product-link";
import { postOwn } from "../own-api";
import { splitBrand } from "./brands";
import type { ProductSearch } from "./types";
export type { ProductSearch } from "./types";

/** every brand's shop sells the same three things */
export const mockProducts: ProductSearch = {
  id: "mock",
  find: async (text) => {
    const said = splitBrand(text);
    return said ? ["Perfume", "Hand Cream", "Body Lotion"].map((kind, i) => ({ url: `https://shop.example/products/${i + 1}`, title: `${said.rest} ${kind}`, image: null })) : [];
  },
};

/** searched by our own server (`/api/products`): a browser may not read another site */
export const shopProducts: ProductSearch = {
  id: "shops",
  async find(text) {
    if (!splitBrand(text)) return [];
    const found = await postOwn<unknown[]>("/api/products", { text });
    return (Array.isArray(found) ? found : []).map(cleanLink).filter((x): x is ProductLink => !!x).slice(0, 3);
  },
};
