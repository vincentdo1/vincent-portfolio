"use client";

import { useMemo } from "react";
import {
  airportPoints,
  arcPoint,
  isLand,
  onSphere,
  turn,
  type Vec3,
} from "@/lib/airports/globe";
import type { Route } from "@/lib/airports/graph";

/** A few thousand evenly spaced points on land, worked out once. */
let land: Vec3[] | null = null;
function landPoints(): Vec3[] {
  if (land) return land;
  land = [];
  const count = 9000;
  const golden = 180 * (3 - Math.sqrt(5));
  for (let k = 0; k < count; k++) {
    const lat = (Math.asin(1 - (2 * (k + 0.5)) / count) * 180) / Math.PI;
    const lon = ((((k * golden) % 360) + 540) % 360) - 180;
    if (isLand(lat, lon)) land.push(onSphere(lat, lon));
  }
  return land;
}

/** One dot per point on the near side, as a single path. */
function dots(points: Vec3[], pitch: number, yaw: number): string {
  let path = "";
  for (const point of points) {
    const [x, y, z] = turn(point, pitch, yaw);
    if (z > 0) path += `M${x.toFixed(3)} ${(-y).toFixed(3)}h0`;
  }
  return path;
}

/**
 * The route finder's globe as an SVG, for visitors without the particle field.
 * Seen from far away, so a point is on the near side when its z is positive.
 */
export function FlatGlobe({
  route,
  pitch,
  yaw,
  className,
}: {
  route: Route | null;
  pitch: number;
  yaw: number;
  className?: string;
}) {
  const ground = useMemo(() => dots(landPoints(), pitch, yaw), [pitch, yaw]);
  const others = useMemo(() => dots(airportPoints, pitch, yaw), [pitch, yaw]);
  const reached = useMemo(
    () =>
      dots(
        (route?.reached ?? []).map((i) => airportPoints[i]),
        pitch,
        yaw,
      ),
    [route, pitch, yaw],
  );

  const legs = (route?.path ?? []).slice(1).map((stop, i) => {
    const from = airportPoints[route!.path[i]];
    const to = airportPoints[stop];
    let line = "";
    let pen = "M";
    for (let k = 0; k <= 48; k++) {
      const [x, y, z] = turn(arcPoint(from, to, k / 48), pitch, yaw);
      const hidden = z < 0 && Math.hypot(x, y) < 1;
      if (!hidden) line += `${pen}${x.toFixed(3)} ${(-y).toFixed(3)}`;
      pen = hidden ? "M" : "L";
    }
    return line;
  });

  return (
    <svg
      viewBox="-1.12 -1.12 2.24 2.24"
      className={className}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle r="1" className="stroke-border" strokeWidth="0.006" />
      <path d={ground} className="stroke-(--field)" strokeWidth="0.013" />
      <path d={others} className="stroke-(--field-hot)" strokeWidth="0.016" />
      <path d={reached} className="stroke-foreground" strokeWidth="0.02" />
      {legs.map((d, i) => (
        <path key={i} d={d} className="stroke-signal" strokeWidth="0.018" />
      ))}
    </svg>
  );
}
