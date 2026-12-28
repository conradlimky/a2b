"use client";
/** Web pages kept with a stop: open, add, take off. `site` is the place's own page and stays. */
import { ExternalLink, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { siteOf, webUrl } from "@/domain/product-link";
import { AddBox } from "@/features/goods/AddBox";

export function StopLinks({ urls, site, editable, onSave }: { urls: string[]; site: string | null; editable: boolean; onSave: (urls: string[]) => void }) {
  const t = useTranslations("places");
  const all = [...new Set([...(site ? [site] : []), ...urls])].filter((u) => webUrl(u)); // a trip file can hold anything
  return (
    <div className="grid gap-2">
      {all.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={t("links")}>
          {all.map((u) => (
            <li key={u} className="flex max-w-full items-center">
              <Button asChild variant="outline" className="h-11 min-w-0 flex-1">
                <a href={u} target="_blank" rel="noreferrer">
                  <ExternalLink /> <span className="truncate">{siteOf(u)}</span>
                </a>
              </Button>
              {editable && urls.includes(u) && (
                <Button variant="ghost" size="icon" className="size-10" aria-label={t("linkRemove", { site: siteOf(u) })} onClick={() => onSave(urls.filter((x) => x !== u))}>
                  <X />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {editable && (
        <AddBox
          label={t("linkAdd")}
          hint={t("linkAdd")}
          button={t("linkAddButton")}
          max={2000}
          onAdd={(x) => {
            const u = webUrl(x) ?? webUrl(`https://${x.trim()}`);
            if (!u) {
              toast.error(t("linkBad"));
              return false;
            }
            if (!urls.includes(u)) onSave([...urls, u]);
          }}
        />
      )}
    </div>
  );
}
