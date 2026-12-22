"use client";

import { useEffect, useRef } from "react";
import { openContext } from "@/lib/field/context";
import { useFieldAllowed } from "@/lib/field/device";
import { setFieldStatus } from "@/lib/field/status";
import { motionPaused } from "@/lib/field/motion";

/**
 * The particle field behind the page: one fixed WebGL canvas, decoration only.
 * Visitors who asked for reduced motion or less data, or whose machine can't
 * draw it, never download the renderer. The page is complete without it.
 */
export function FieldBackdrop() {
  const host = useRef<HTMLDivElement>(null);
  const allowed = useFieldAllowed();

  useEffect(() => {
    if (allowed === null) return;
    if (!allowed) {
      setFieldStatus("off");
      return;
    }
    let cancelled = false;
    let stop: (() => void) | null = null;
    // A new canvas each time: once a context is released, its canvas can't
    // make another, and React runs this effect twice in development.
    const canvas = document.createElement("canvas");
    canvas.className = "h-full w-full";
    canvas.dataset.fieldCanvas = "";

    const fail = () => {
      stop?.();
      canvas.remove();
      setFieldStatus("off");
    };

    const load = () => {
      const gl = openContext(canvas);
      if (!gl) return fail();
      import("@/lib/field/renderer")
        .then(({ startField }) => {
          if (cancelled || !host.current) return;
          host.current.append(canvas);
          const cores = navigator.hardwareConcurrency ?? 4;
          stop = startField(gl, {
            light: window.innerWidth < 768 || cores <= 4,
            still: motionPaused,
            onFail: fail,
          });
          setFieldStatus("on");
        })
        .catch(fail);
    };

    // after the page is interactive; it's only decoration
    // (Safari has no requestIdleCallback)
    const hasIdle = "requestIdleCallback" in window;
    const handle = hasIdle
      ? requestIdleCallback(load, { timeout: 1500 })
      : setTimeout(load, 300);

    return () => {
      cancelled = true;
      if (hasIdle) cancelIdleCallback(handle as number);
      else clearTimeout(handle);
      stop?.();
      canvas.remove();
    };
  }, [allowed]);

  return (
    <div
      ref={host}
      aria-hidden="true"
      // lvh, so a phone's address bar sliding away doesn't resize the canvas
      className="pointer-events-none fixed inset-x-0 top-0 z-0 h-lvh print:hidden"
    />
  );
}
