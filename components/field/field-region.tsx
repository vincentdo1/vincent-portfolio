"use client";

import { useEffect } from "react";
import type { ShapeKey } from "@/lib/field/order";
import { registerSection } from "@/lib/field/registry";

/**
 * Registers a section, by id, as the owner of a field shape, so the section
 * itself can stay a server component. Renders nothing.
 */
export function FieldRegion({
  targetId,
  shape,
}: {
  targetId: string;
  shape: ShapeKey;
}) {
  useEffect(() => {
    const section = document.getElementById(targetId);
    if (section) return registerSection(section, shape);
  }, [targetId, shape]);

  return null;
}
