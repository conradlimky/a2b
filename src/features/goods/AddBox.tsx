"use client";
/** A one-line "add a thing" box; `onAdd` returns false to refuse, which keeps what was typed. */
import { Plus } from "lucide-react";
import { useState } from "react";
import { TextInput } from "@/components/form";
import { Button } from "@/components/ui/button";

export function AddBox({ label, hint, button, max = 120, onAdd }: { label: string; hint: string; button: string; max?: number; onAdd: (text: string) => void | false }) {
  const [text, setText] = useState("");
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        if (onAdd(text) !== false) setText("");
      }}
    >
      <TextInput aria-label={label} placeholder={hint} value={text} maxLength={max} onChange={(e) => setText(e.target.value)} className="min-w-0 flex-1" />
      <Button type="submit" className="h-11">
        <Plus /> {button}
      </Button>
    </form>
  );
}
