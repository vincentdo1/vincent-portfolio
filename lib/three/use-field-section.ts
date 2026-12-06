"use client";

import { useEffect, useRef } from "react";
import { registerSection } from "@/lib/three/field";
import type { ShapeKey } from "@/lib/three/shapes";

/**
 * Marks a section as the owner of a point-field shape: attach the returned ref
 * to the section. Inert when the canvas never mounts.
 */
export function useFieldSection<T extends HTMLElement = HTMLElement>(
  shape: ShapeKey,
  hero = false,
) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return registerSection(el, shape, hero);
  }, [shape, hero]);

  return ref;
}
