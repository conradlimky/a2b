"use client";
/** A thing's product page: its picture and name, opening the shop's page; or the box to paste its link into. */
import { ExternalLink, ImagePlus, Link2Off, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { TextInput } from "@/components/form";
import { Button } from "@/components/ui/button";
import { cleanLink, siteOf, webUrl, type ProductLink } from "@/domain/product-link";
import type { ChecklistItem } from "@/domain/types";
import { smallPhoto } from "@/features/journal/resize";
import { cn } from "@/lib/utils";
import { providers } from "@/providers/registry";

/** a shop may refuse to lend its picture: `instead` stands in for a missing or broken one */
export function ProductImage({ src, className, instead = null }: { src: string | null; className?: string; instead?: React.ReactNode }) {
  const [broken, setBroken] = useState(false);
  if (broken || !src) return instead;
  // eslint-disable-next-line @next/next/no-img-element -- any shop's address, already small
  return <img src={src} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setBroken(true)} className={cn("bg-white", className)} />;
}

export function ProductCard({ item, editable, onSave }: { item: ChecklistItem; editable: boolean; onSave: (link: ProductLink | null) => void }) {
  const t = useTranslations("cart");
  const link = cleanLink(item.link);
  const [text, setText] = useState("");
  const [reading, setReading] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  async function paste(value: string) {
    const url = webUrl(value);
    if (!url) return void toast.error(t("badLink"));
    setReading(true);
    const found = await providers().preview.read(url);
    setReading(false);
    setText("");
    onSave({ url, title: found?.title ?? null, image: found?.image ?? null });
    if (!found) toast(t("noPreview", { site: siteOf(url) }));
  }
  async function photo(f: File | undefined) {
    if (!f || !link) return;
    try {
      onSave({ ...link, image: await smallPhoto(f) });
    } catch {
      toast.error(t("badPhoto"));
    }
  }

  if (!link)
    return editable ? (
      <form
        className="flex gap-2"
        data-product-form
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim() && !reading) void paste(text);
        }}
      >
        <TextInput type="url" inputMode="url" aria-label={t("link")} placeholder={t("linkHint")} value={text} disabled={reading} onChange={(e) => setText(e.target.value)} className="min-w-0 flex-1" />
        <Button type="submit" className="h-11" disabled={reading}>
          {reading ? <Loader2 aria-label={t("reading")} className="animate-spin" /> : t("linkAdd")}
        </Button>
      </form>
    ) : null;

  return (
    <div className="grid gap-1" data-product>
      <a href={link.url} target="_blank" rel="noreferrer noopener" className="grid overflow-hidden rounded-xl border-2 border-line bg-surface hover:border-edge">
        {link.image && <ProductImage key={link.image} src={link.image} className="h-44 w-full object-contain" />}
        <span className="flex items-center gap-2 p-3">
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 font-extrabold [overflow-wrap:anywhere]">{link.title ?? item.text}</span>
            <span className="block truncate text-[13px] text-mute">{siteOf(link.url)}</span>
          </span>
          <ExternalLink aria-hidden className="size-5 shrink-0 text-action" />
          <span className="sr-only">{t("newTab")}</span>
        </span>
      </a>
      {editable && (
        <div className="flex flex-wrap gap-1">
          <input ref={file} type="file" accept="image/*" aria-label={t("photo")} className="hidden" onChange={(e) => (void photo(e.target.files?.[0]), (e.target.value = ""))} />
          <Button variant="ghost" size="sm" className="h-10 text-[14px]" onClick={() => file.current?.click()}>
            <ImagePlus /> {t(link.image ? "photoChange" : "photo")}
          </Button>
          <Button variant="ghost" size="sm" className="h-10 text-[14px]" onClick={() => onSave(null)}>
            <Link2Off /> {t("linkRemove")}
          </Button>
        </div>
      )}
    </div>
  );
}
