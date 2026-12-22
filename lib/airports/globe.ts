import { airports, kmBetween, routesFrom } from "./graph.ts";
import { LAND_RUNS } from "./data.ts";

/** Geometry shared by the particle globe and the flat SVG that stands in for it. */

export type Vec3 = [x: number, y: number, z: number];

const RAD = Math.PI / 180;

/** On the unit sphere, with y through the north pole and z through 0°N 0°E. */
export function onSphere(lat: number, lon: number): Vec3 {
  const ring = Math.cos(lat * RAD);
  return [
    ring * Math.sin(lon * RAD),
    Math.sin(lat * RAD),
    ring * Math.cos(lon * RAD),
  ];
}

export const airportPoints: Vec3[] = airports.map((a) =>
  onSphere(a.lat, a.lon),
);

/**
 * The great circle from a to b at `t`, raised off the surface so long routes
 * clear the globe.
 */
export function arcPoint(a: Vec3, b: Vec3, t: number): Vec3 {
  const dot = Math.min(
    1,
    Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]),
  );
  const angle = Math.acos(dot);
  const s = Math.sin(angle);
  const wa = s < 1e-6 ? 1 - t : Math.sin((1 - t) * angle) / s;
  const wb = s < 1e-6 ? t : Math.sin(t * angle) / s;
  const lift = 1 + Math.sin(t * Math.PI) * angle * 0.11;
  return [
    (a[0] * wa + b[0] * wb) * lift,
    (a[1] * wa + b[1] * wb) * lift,
    (a[2] * wa + b[2] * wb) * lift,
  ];
}

/** The angles that show a route best: its middle in front, a little high. */
export function facing(path: number[]): { pitch: number; yaw: number } {
  let x = 0;
  let y = 0;
  let z = 0;
  path.forEach((stop, i) => {
    // stops in between count for less than the two ends
    const weight = i === 0 || i === path.length - 1 ? 1 : 0.6;
    x += airportPoints[stop][0] * weight;
    y += airportPoints[stop][1] * weight;
    z += airportPoints[stop][2] * weight;
  });
  // opposite sides of the world have no middle
  if (Math.hypot(x, y, z) < 0.05) [x, y, z] = airportPoints[path[0]];
  const lat = Math.asin(y / Math.hypot(x, y, z));
  return {
    // Looking from below the route shows its arcs rising off the surface. The
    // limits keep the globe from ever facing a pole.
    pitch: Math.max(-0.5, Math.min(0.62, lat - 0.3)),
    yaw: -Math.atan2(x, z),
  };
}

/** Turns a point the way the globe is turned: yaw first, then pitch. */
export function turn([x, y, z]: Vec3, pitch: number, yaw: number): Vec3 {
  const x1 = x * Math.cos(yaw) + z * Math.sin(yaw);
  const z1 = -x * Math.sin(yaw) + z * Math.cos(yaw);
  return [
    x1,
    y * Math.cos(pitch) - z1 * Math.sin(pitch),
    y * Math.sin(pitch) + z1 * Math.cos(pitch),
  ];
}

let mask: Uint8Array | null = null;

/** Whether a 1° cell is land. */
export function isLand(lat: number, lon: number): boolean {
  if (!mask) {
    mask = new Uint8Array(180 * 360);
    let cell = 0;
    let land = 0;
    for (const run of LAND_RUNS.split(" ")) {
      const length = parseInt(run, 36);
      if (land) mask.fill(1, cell, cell + length);
      cell += length;
      land ^= 1;
    }
  }
  const row = Math.min(179, Math.max(0, Math.floor(90 - lat)));
  const col = (((Math.floor(lon + 180) % 360) + 360) % 360) | 0;
  return mask[row * 360 + col] === 1;
}

/**
 * Real routes for the globe to show at rest: the longest ones between the
 * busiest airports, at most a few per airport so they spread out.
 */
export function showcaseRoutes(limit: number): [from: number, to: number][] {
  const busy = 90; // airports are sorted busiest first
  const uses = new Uint8Array(airports.length);
  const picked: [number, number][] = [];
  const candidates: [number, number, number][] = [];
  for (let from = 0; from < busy; from++)
    for (const to of routesFrom[from])
      if (to < busy && from < to)
        candidates.push([kmBetween(from, to), from, to]);
  candidates.sort((a, b) => b[0] - a[0]);
  for (
    let perAirport = 1;
    picked.length < limit && perAirport < 12;
    perAirport++
  )
    for (const [, from, to] of candidates) {
      if (picked.length >= limit) break;
      if (uses[from] >= perAirport || uses[to] >= perAirport) continue;
      uses[from]++;
      uses[to]++;
      picked.push([from, to]);
    }
  return picked;
}
