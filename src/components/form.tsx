/** Small form building blocks on top of shadcn, in A2B's sizes (44 px touch targets). */
import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: ReactNode;
  hint?: ReactNode;
  children: (id: string, hintId?: string) => ReactNode;
  className?: string;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className={cn("grid gap-1.5", className)}>
      <label htmlFor={id} className="text-[13.5px] font-semibold">
        {label}
      </label>
      {children(id, hintId)}
      {hint && (
        <p id={hintId} className="text-[12.5px] text-mute">
          {hint}
        </p>
      )}
    </div>
  );
}

export const inputClass =
  "h-11 rounded-lg border border-line bg-surface px-3 text-[15px] outline-none focus-visible:border-action focus-visible:ring-3 focus-visible:ring-action/30";

export function NativeSelect({
  className,
  ...props
}: ComponentProps<"select">) {
  return <select {...props} className={cn(inputClass, "pr-8", className)} />;
}

export function TextInput({ className, ...props }: ComponentProps<"input">) {
  return (
    <input {...props} className={cn(inputClass, "w-full min-w-0", className)} />
  );
}

/** Segmented choice (radio group) for 2–4 options. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex rounded-lg border border-line bg-sunk p-0.5"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "min-h-10 rounded-md px-3 text-[14px] font-semibold text-mute",
            value === o.value && "bg-surface text-ink shadow-sm",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
