import type { ShapeKey } from "@/lib/field/order";

/**
 * Where a section wants its shape. The particle field draws there; without
 * the field, a still picture of the shape shows instead.
 */
export function FieldSlot({
  shape,
  className = "",
}: {
  shape: ShapeKey;
  className?: string;
}) {
  return (
    <div data-field-slot="" aria-hidden="true" className={className}>
      {/* eslint-disable-next-line @next/next/no-img-element -- hidden unless
          the field is off, and a lazy image that isn't displayed never loads */}
      <img
        src={`/field/${shape}.webp`}
        alt=""
        width={720}
        height={720}
        loading="lazy"
        decoding="async"
        className="field-still"
      />
    </div>
  );
}

/**
 * One place beside a column of sections, on wide screens. It stays put while
 * they scroll past, so their shapes morph into each other where they stand.
 * Goes inside a `data-field-scope` element with the sections.
 */
export function FieldStage({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`field-stage pointer-events-none absolute inset-y-0 right-0 hidden lg:block ${className}`}
    >
      <div
        data-field-stage=""
        className="sticky top-[18vh] h-[64vh] max-h-160"
      />
    </div>
  );
}
