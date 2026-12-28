"use client";
/** Renaming in place: a pencil (`RenameButton`) that swaps the name for a field (`NameInput`). Enter or leaving saves, Escape doesn't. */
import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TextInput } from "./form";

export function RenameButton({ name, onClick, className }: { name: string; onClick: () => void; className?: string }) {
  const t = useTranslations("rename");
  return (
    <Button variant="ghost" size="icon" className={cn("size-10", className)} data-rename aria-label={t("button", { name })} onClick={onClick}>
      <Pencil />
    </Button>
  );
}

interface Props {
  name: string;
  /** what the field is for; "Name of {name}" if left out */
  label?: string;
  max?: number;
  /** an emptied field is saved too; without this it keeps the old name */
  clearable?: boolean;
  placeholder?: string;
  onSave: (name: string) => void;
  onClose: () => void;
  className?: string;
}

export function NameInput({ name, label, max = 120, clearable, placeholder, onSave, onClose, className }: Props) {
  const t = useTranslations("rename");
  const closed = useRef(false);
  const close = (typed: string | null) => {
    if (closed.current) return;
    closed.current = true;
    const v = typed?.trim();
    if (v != null && v !== name && (v || clearable)) onSave(v);
    onClose();
  };
  return (
    <TextInput
      autoFocus
      aria-label={label ?? t("field", { name })}
      defaultValue={name}
      maxLength={max}
      placeholder={placeholder}
      data-own-escape
      // a press and hold here selects text; it doesn't drag the row
      onTouchStart={(e) => e.stopPropagation()}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={(e) => close(e.currentTarget.value)}
      onKeyDown={(e) => {
        // Enter also finishes a Korean or Japanese syllable
        if ((e.key !== "Enter" && e.key !== "Escape") || e.nativeEvent.isComposing) return;
        e.preventDefault();
        const row = e.currentTarget.closest("li, section, [role=group]");
        close(e.key === "Enter" ? e.currentTarget.value : null);
        requestAnimationFrame(() => row?.querySelector<HTMLElement>("[data-rename]")?.focus());
      }}
      className={cn("select-text", className)}
    />
  );
}
