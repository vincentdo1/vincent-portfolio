"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether this visitor gets the particle field. Re-read if they change their
 * motion or data-saving setting mid-visit.
 */
const MOTION = "(prefers-reduced-motion: reduce)";

type Connection = EventTarget & { saveData?: boolean };
const connection = () =>
  (navigator as Navigator & { connection?: Connection }).connection;

function subscribe(onChange: () => void) {
  const motion = window.matchMedia(MOTION);
  motion.addEventListener("change", onChange);
  connection()?.addEventListener?.("change", onChange);
  return () => {
    motion.removeEventListener("change", onChange);
    connection()?.removeEventListener?.("change", onChange);
  };
}

/** Whether the browser was told to go easy on data. */
export const savesData = () => connection()?.saveData === true;

const allowed = () => !window.matchMedia(MOTION).matches && !savesData();

/** Null until the page has hydrated: the server can't know. */
export function useFieldAllowed(): boolean | null {
  return useSyncExternalStore<boolean | null>(subscribe, allowed, () => null);
}
