import { SHAPE_ORDER, type ShapeKey } from "./order.ts";

/**
 * Connects the page to the particle field behind it.
 *
 * Each section registers a shape. The field morphs to whichever registered
 * section is nearest the middle of the viewport, and layout decides where the
 * shape goes: it fills the section's `[data-field-slot]` element. Sections that
 * take turns in one place, like the roles, sit inside a `[data-field-scope]`
 * and share its sticky `[data-field-stage]` instead. A section with neither
 * gets a dim shape behind its text.
 *
 * Never register two sections that can share a vertical band: they'd tie, and
 * insertion order would pick the shape.
 *
 * Nothing here listens or measures until the renderer asks, so visitors
 * without the field pay nothing for it.
 */

type Entry = {
  section: HTMLElement;
  /** Where the shape can go, best first. Layout may hide any of them. */
  slots: HTMLElement[];
  index: number;
};

export type Place = {
  /** Centre of the shape, in CSS pixels from the viewport's top left. */
  x: number;
  y: number;
  /** Width and height available to it. */
  width: number;
  height: number;
  /** False when the shape sits behind text and has to stay dim. */
  clear: boolean;
};

const entries = new Set<Entry>();

/** Where each shape goes, by position in SHAPE_ORDER. */
export const places: Place[] = SHAPE_ORDER.map(() => ({
  x: 0,
  y: 0,
  width: 0,
  height: 0,
  clear: false,
}));

/** The section whose shape is showing. CSS marks it with `data-current`. */
let current: HTMLElement | null = null;
function setCurrent(section: HTMLElement | null) {
  if (section === current) return;
  current?.removeAttribute("data-current");
  section?.setAttribute("data-current", "");
  current = section;
}

let wake: (() => void) | null = null;

/** The renderer's hook for restarting its loop, or null once it stops. */
export function setWaker(fn: (() => void) | null) {
  wake = fn;
  if (!fn) setCurrent(null);
}

/** Restart the field's loop, for a change it can't see coming. */
export function wakeField() {
  wake?.();
}

/** Registers `section` as the owner of a shape. Returns the undo. */
export function registerSection(
  section: HTMLElement,
  shape: ShapeKey,
): () => void {
  const entry: Entry = {
    section,
    slots: [
      (
        section.closest("[data-field-scope]") ?? section
      ).querySelector<HTMLElement>("[data-field-stage]"),
      section.querySelector<HTMLElement>("[data-field-slot]"),
    ].filter((slot) => slot instanceof HTMLElement),
    index: SHAPE_ORDER.indexOf(shape),
  };
  entries.add(entry);
  wake?.();
  return () => {
    entries.delete(entry);
  };
}

/**
 * Reads the layout, updates `places`, and returns the position in SHAPE_ORDER
 * the field should be at.
 */
export function measure(width: number, height: number): number {
  const middle = height / 2;
  let nearest = Infinity;
  let target = 0;
  let owner: HTMLElement | null = null;

  for (const { section, slots, index } of entries) {
    const box = section.getBoundingClientRect();
    if (box.height === 0) continue;
    const away = Math.max(box.top - middle, middle - box.bottom, 0);
    if (away < nearest) {
      nearest = away;
      target = index;
      owner = section;
    }

    const place = places[index];
    const room = slots
      .map((slot) => slot.getBoundingClientRect())
      .find((rect) => rect.width > 0);
    if (room) {
      place.x = room.left + room.width / 2;
      place.y = room.top + room.height / 2;
      place.width = room.width;
      place.height = room.height;
      place.clear = true;
    } else {
      place.x = width / 2;
      place.y = height * 0.45;
      place.width = width * 0.92;
      place.height = height * 0.7;
      place.clear = false;
    }
  }
  setCurrent(owner);
  return target;
}
