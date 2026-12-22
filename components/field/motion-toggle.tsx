"use client";

import { Pause, Play } from "lucide-react";
import { setMotionPaused, useMotionPaused } from "@/lib/field/motion";

/**
 * Stops the field from moving by itself. Reduced motion turns it off
 * altogether; this is for anyone who didn't set that but wants it still.
 */
export function MotionToggle({
  className,
  iconOnly = false,
}: {
  className: string;
  iconOnly?: boolean;
}) {
  const paused = useMotionPaused();
  const Icon = paused ? Play : Pause;
  return (
    <button
      type="button"
      onClick={() => setMotionPaused(!paused)}
      className={`field-control ${className}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span className={iconOnly ? "sr-only" : undefined}>
        {paused ? "Play motion" : "Pause motion"}
      </span>
    </button>
  );
}
