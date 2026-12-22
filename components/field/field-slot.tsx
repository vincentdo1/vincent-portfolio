import type { ShapeKey } from "@/lib/field/order";

/** A picture of a shape, shown only while the field isn't drawing. */
function Still({ shape }: { shape: ShapeKey }) {
  return (
    // A lazy image that isn't displayed never loads, so this costs visitors
    // with the field nothing.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/field/${shape}.webp`}
      alt=""
      width={800}
      height={800}
      loading="lazy"
      decoding="async"
      className="field-still"
    />
  );
}

/** Where a section wants its shape. The particle field draws there. */
export function FieldSlot({
  shape,
  className = "",
}: {
  shape: ShapeKey;
  className?: string;
}) {
  return (
    <div data-field-slot="" aria-hidden="true" className={className}>
      <Still shape={shape} />
    </div>
  );
}

/**
 * One place beside a column of text, on wide screens. It stays put while the
 * text scrolls past, so shapes that share it morph into each other where they
 * stand. Goes inside a `data-field-scope` element with the sections.
 *
 * Pass a shape if the stage has only one. Without the field, that one's
 * picture shows here; shared stages leave it to each section's own slot.
 */
export function FieldStage({
  shape,
  className = "",
}: {
  shape?: ShapeKey;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-y-0 right-0 hidden lg:block ${className}`}
    >
      <div data-field-stage="" className="sticky top-[18vh] h-[64vh] max-h-160">
        {shape && <Still shape={shape} />}
      </div>
    </div>
  );
}
