import type { ReactNode } from "react";

export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      className="panel-flat p-5"
      aria-label={title}
    >
      <h2 className="a2b-title mb-3 text-[20px]">{title}</h2>
      {children}
    </section>
  );
}
