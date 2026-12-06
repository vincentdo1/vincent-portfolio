"use client";

import { SHAPE_ORDER, shapeIndex, type ShapeKey } from "@/lib/three/shapes";

/**
 * Connects the page's sections to the point field behind them. The field
 * morphs to whichever registered element is nearest the middle of the
 * viewport.
 *
 * Never register two elements that can share a vertical band: they tie at
 * distance zero and insertion order picks the shape. So Featured Work
 * registers once for both cards (they share a row on desktop), while each
 * experience role registers on its own (they always stack).
 */

const SEGMENTS = Math.max(1, SHAPE_ORDER.length - 1);

type Entry = { el: HTMLElement; index: number; hero: boolean };

const registry = new Set<Entry>();

export const field = {
  /** Where the morph should settle, 0→1 across SHAPE_ORDER. */
  target: 0,
  /** Animated position, owned by the render loop. */
  progress: 0,
  /** 1 while the intro owns the screen. */
  heroPresence: 1,
  /** Animated pull-back, owned by the render loop. */
  recede: 0,
};

let frame = 0;
let listening = false;

/**
 * Called when `target` changes. The canvas only renders on demand, and a frame
 * woken by scroll can run before this measurement writes the new target, so
 * the change wakes the canvas itself.
 */
let onTargetChange: (() => void) | null = null;

export function setFieldWaker(fn: (() => void) | null) {
  onTargetChange = fn;
}

function measure() {
  frame = 0;
  if (registry.size === 0) return;

  const vh = window.innerHeight;
  const mid = vh / 2;

  let bestDist = Infinity;
  let bestIndex = 0;

  for (const entry of registry) {
    const r = entry.el.getBoundingClientRect();
    if (r.height === 0) continue;

    const dist =
      r.top > mid ? r.top - mid : r.bottom < mid ? mid - r.bottom : 0;
    if (dist < bestDist) {
      bestDist = dist;
      bestIndex = entry.index;
    }

    if (entry.hero) {
      field.heroPresence = Math.max(0, Math.min(1, r.bottom / vh));
    }
  }

  const next = bestIndex / SEGMENTS;
  if (next !== field.target) {
    field.target = next;
    onTargetChange?.();
  }
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(measure);
}

function start() {
  if (listening) return;
  listening = true;
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  measure();
}

function stop() {
  if (!listening || registry.size > 0) return;
  listening = false;
  window.removeEventListener("scroll", schedule);
  window.removeEventListener("resize", schedule);
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
}

/**
 * Register a major section as the owner of a shape. Returns the unregister fn.
 * Safe to call when there is no canvas — the registry is inert without one.
 */
export function registerSection(
  el: HTMLElement,
  shape: ShapeKey,
  hero = false,
): () => void {
  const entry: Entry = { el, index: shapeIndex(shape), hero };
  registry.add(entry);
  start();
  schedule();
  return () => {
    registry.delete(entry);
    stop();
  };
}

/** True once the morph and the pull-back have both stopped moving. */
export function fieldSettled(): boolean {
  // the intro's idle drift never settles, so only the receded state counts
  if (field.recede < 0.9) return false;
  return (
    Math.abs(field.progress - field.target) < 0.0005 &&
    Math.abs(field.recede - (1 - field.heroPresence)) < 0.002
  );
}
