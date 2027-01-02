"use client";
/** Product pages from the brand's own shop, for a thing with a brand in its name (D137). Nothing is saved until one is picked. */
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cleanLink, siteOf, type ProductLink } from "@/domain/product-link";
import type { ChecklistItem } from "@/domain/types";
import { splitBrand } from "@/providers/products/brands";
import { providers } from "@/providers/registry";
import { ProductImage } from "./ProductCard";

const KEY = "a2b.no-product";
/** names turned down on this device; the newest 200 */
function turnedDown(): string[] {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(x) ? x : [];
  } catch {
    return [];
  }
}

export function Suggestions({ item, onPick }: { item: ChecklistItem; onPick: (link: ProductLink) => void }) {
  const t = useTranslations("cart");
  const name = `${item.id} ${item.text}`;
  const [no, setNo] = useState(turnedDown);
  const wanted = !no.includes(name) && !!splitBrand(item.text);
  const { data } = useQuery({ queryKey: ["products", item.text], queryFn: () => providers().products.find(item.text), enabled: wanted, staleTime: Infinity, retry: false });
  // a link to that shop is already the answer; one to another shop may be swapped
  const has = cleanLink(item.link);
  if (!wanted || !data?.length || (has && data.some((p) => siteOf(p.url) === siteOf(has.url)))) return null;
  const dismiss = () => {
    const all = [...turnedDown(), name].slice(-200);
    try {
      localStorage.setItem(KEY, JSON.stringify(all));
    } catch {
      /* private window: gone until the next visit */
    }
    setNo(all);
  };
  return (
    <section aria-label={`${t("suggested")}: ${item.text}`} className="grid w-0 min-w-full basis-full gap-1 pb-2" data-suggestions>
      <div className="flex items-center justify-between">
        <h3 className="text-[13px] font-bold text-mute">{t("suggested")}</h3>
        <Button variant="ghost" size="icon" className="size-10" aria-label={t("dismiss")} onClick={dismiss}>
          <X />
        </Button>
      </div>
      <ul className="grid gap-1.5">
        {data.map((p) => (
          <li key={p.url} className="flex min-h-14 items-center rounded-xl border-2 border-line bg-surface hover:border-edge">
            <button type="button" className="flex min-w-0 flex-1 items-center gap-2 p-1.5 text-left" onClick={() => onPick(p)}>
              <ProductImage key={p.image} src={p.image} className="size-11 shrink-0 rounded-lg object-cover" />
              <span className="min-w-0 flex-1">
                <span className="sr-only">{t("use")}: </span>
                <span className="line-clamp-2 text-[14px] leading-tight font-semibold [overflow-wrap:anywhere]">{p.title}</span>
                <span className="block truncate text-[13px] text-mute">{siteOf(p.url)}</span>
              </span>
            </button>
            <a href={p.url} target="_blank" rel="noreferrer noopener" aria-label={t("productPage", { name: p.title ?? item.text })} className="grid size-11 shrink-0 place-items-center rounded-lg text-action hover:bg-pop hover:text-pop-ink">
              <ExternalLink aria-hidden className="size-5" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
