"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether the particle field is drawing. Demos that use it as their display
 * fall back to SVG when it isn't, and CSS shows still pictures of the shapes
 * (see `.field-still` in globals.css).
 */
type Status = "waiting" | "on" | "off";

let status: Status = "waiting";
const listeners = new Set<() => void>();

export function setFieldStatus(next: Status) {
  status = next;
  document.documentElement.dataset.field = next;
  for (const notify of listeners) notify();
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

export function useFieldStatus(): Status {
  return useSyncExternalStore(
    subscribe,
    () => status,
    () => "waiting",
  );
}
