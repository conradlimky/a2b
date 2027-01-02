import type { ProductLink } from "@/domain/product-link";

export interface ProductSearch {
  readonly id: string;
  /** up to 3 pages from the brand's own shop, best first; [] without a brand we know, a match or an answer */
  find(text: string): Promise<ProductLink[]>;
}
