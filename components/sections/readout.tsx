import type { Readout as ReadoutItem } from "@/lib/content";

/** Columns per item count. Literal class names, so Tailwind generates them. */
const COLUMNS: Record<number, string> = {
  2: "xs:grid-cols-2",
  3: "xs:grid-cols-3",
};

/** The label and value pairs under the intro, the projects, and the roles. */
export function Readout({
  items,
  stacked = false,
  className = "",
}: {
  items: readonly ReadoutItem[];
  /** One column again from `lg` up, for a narrow place beside the copy. */
  stacked?: boolean;
  className?: string;
}) {
  return (
    <dl
      // one column below `xs` (360px), where three are too narrow for a label
      // like THROUGHPUT
      className={`grid grid-cols-1 content-start gap-y-3 ${COLUMNS[items.length] ?? "xs:grid-cols-3"} ${stacked ? "lg:grid-cols-1" : ""} ${className}`}
    >
      {items.map((r) => (
        <div
          key={r.label}
          className="flex min-w-0 items-baseline justify-between gap-3 border-l border-border-strong pl-3 xs:block sm:pl-4"
        >
          <dt className="font-mono text-[11px] lg:text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground sm:tracking-[0.14em]">
            {r.label}
          </dt>
          <dd className="font-display text-xl uppercase leading-none text-primary xs:mt-1.5 sm:text-2xl">
            {r.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
