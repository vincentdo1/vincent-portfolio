"use client";

import { useDeviceProfile } from "@/lib/three/device";
import { MorphScene } from "@/components/three/morph-scene-dynamic";

/**
 * Decides whether to draw the field before importing it, so visitors without
 * WebGL, with reduced motion, or with Save-Data never download the ~194 KB
 * (Brotli) Three.js chunk. `lib/three/device.ts` imports no Three.js.
 */
export function FieldBackdrop({ className }: { className?: string }) {
  const device = useDeviceProfile();

  if (!device.ready) return null;
  if (!device.gl) return null;
  if (device.reduced) return null;
  if (device.saveData) return null;

  return <MorphScene className={className} />;
}
