"use client";

import { useSyncExternalStore } from "react";
import { wakeField } from "./registry.ts";

/**
 * The visitor's own switch for ambient motion, in the footer. Paused, the
 * field still follows the page as it scrolls but nothing moves by itself.
 */
const KEY = "motion";
const listeners = new Set<() => void>();
let paused: boolean | null = null;

export function motionPaused(): boolean {
  if (paused === null) {
    try {
      paused = localStorage.getItem(KEY) === "paused";
    } catch {
      paused = false; // storage can be blocked
    }
  }
  return paused;
}

export function setMotionPaused(next: boolean) {
  paused = next;
  try {
    if (next) localStorage.setItem(KEY, "paused");
    else localStorage.removeItem(KEY);
  } catch {
    // still applies to this visit
  }
  wakeField();
  for (const notify of listeners) notify();
}

export function useMotionPaused(): boolean {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => {
        listeners.delete(notify);
      };
    },
    motionPaused,
    () => false,
  );
}
