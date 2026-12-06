import { cn } from "@/lib/utils";
import type { Readout as ReadoutItem } from "@/lib/content";

/**
 * Columns per item count. Literal class names so Tailwind generates them; a
 * count with no entry falls back to three.
 */
const COLUMNS: Record<number, string> = {
  2: "xs:grid-cols-2",
  3: "xs:grid-cols-3",
};

/**
 * The label/value readout on the intro, projects, and roles: an equal-column
 * `<dl>` grid, so cells keep the same width whatever their content.
 */
export function Readout({
  items,
  className,
}: {
  items: readonly ReadoutItem[];
  className?: string;
}) {
  return (
    <dl
      className={cn(
        // One column below `xs` (360px): at 320px three columns are too
        // narrow for labels like THROUGHPUT. gap-px over the border-coloured
        // background draws the dividers, so the column count must match the
        // item count (an empty column renders as a solid block).
        "grid grid-cols-1 gap-px border border-border/60 bg-border/60",
        COLUMNS[items.length] ?? "xs:grid-cols-3",
        className,
      )}
    >
      {items.map((r) => (
        <div
          key={r.label}
          className="bg-background px-3 py-2.5 sm:px-4 sm:py-3 flex items-baseline justify-between gap-3 xs:block"
        >
          {/* tighter tracking in the three-column layout buys back the width
              the labels need; the stacked layout has room for the full 0.16em */}
          <dt className="font-mono text-[11px] uppercase tracking-[0.16em] xs:tracking-[0.08em] sm:tracking-[0.14em] text-muted-foreground">
            {r.label}
          </dt>
          <dd className="font-display text-base sm:text-lg uppercase text-primary leading-tight xs:mt-1 text-right xs:text-left">
            {r.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
