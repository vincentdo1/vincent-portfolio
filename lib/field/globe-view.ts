import type { Route } from "../airports/graph.ts";
import { wakeField } from "./registry.ts";

/**
 * What the route finder asks the particle globe to show. The finder writes
 * it, the renderer reads it and reports back where each airport landed.
 */

/** Where an airport is, in CSS pixels from the globe's centre. */
export type Spot = { x: number; y: number; front: boolean };

export const globeView = {
  route: null as Route | null,
  /** Goes up with each new route, so the renderer knows to replay it. */
  version: 0,
  /** The angles that put the route in front, in radians. */
  pitch: 0.55,
  yaw: 1.2,
  /** True while a pointer is turning the globe. */
  held: false,
  /** Called on every frame that draws the globe, and with null once it stops. */
  onFrame: null as ((spot: ((airport: number) => Spot) | null) => void) | null,
};

export function showRoute(route: Route, view: { pitch: number; yaw: number }) {
  globeView.route = route;
  globeView.version++;
  globeView.pitch = view.pitch;
  globeView.yaw = view.yaw;
  wakeField();
}

/** Turns the globe with a pointer that has hold of it. Returns the new angles. */
export function dragGlobe(pitch: number, yaw: number) {
  globeView.pitch = Math.max(-1.3, Math.min(1.3, globeView.pitch + pitch));
  globeView.yaw += yaw;
  globeView.held = true;
  wakeField();
  return { pitch: globeView.pitch, yaw: globeView.yaw };
}

export function releaseGlobe() {
  globeView.held = false;
  wakeField();
}

/** Hands `listener` the globe's projection on every frame. Returns the undo. */
export function onGlobeFrame(listener: NonNullable<typeof globeView.onFrame>) {
  globeView.onFrame = listener;
  wakeField();
  return () => {
    if (globeView.onFrame === listener) globeView.onFrame = null;
  };
}

/** The brain fires harder while the chess search runs. 0 is at rest, 1 is full. */
export const activity = { thinking: 0 };

export function setThinking(on: boolean) {
  activity.thinking = on ? 1 : 0;
  wakeField();
}
