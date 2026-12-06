"use client";

import { useEffect } from "react";
import { registerSection } from "@/lib/three/field";
import type { ShapeKey } from "@/lib/three/shapes";

/**
 * Registers a section, by id, as the owner of a field shape. Lets a server
 * component take part without becoming a client component (a ref would force
 * that). Renders nothing.
 */
export function FieldRegion({
  targetId,
  shape,
}: {
  targetId: string;
  shape: ShapeKey;
}) {
  useEffect(() => {
    const el = document.getElementById(targetId);
    if (!el) return;
    return registerSection(el, shape);
  }, [targetId, shape]);

  return null;
}
