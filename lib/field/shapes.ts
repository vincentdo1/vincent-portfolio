import {
  airportPoints,
  arcPoint,
  isLand,
  onSphere,
  showcaseRoutes,
} from "../airports/globe.ts";
import { routesFrom } from "../airports/graph.ts";
import { KNIGHT_OUTLINE, smoothOutline } from "./knight-outline.ts";
import type { ShapeKey } from "./order.ts";

/**
 * The particle shapes, generated in code. The globe is the only one with data
 * behind it: its lights and arcs are the airports and routes in
 * lib/airports/data.ts.
 *
 * Every shape is `count` points of x, y, z, w. From 0 to 1, w is how far along
 * a path the point sits, and the renderer runs pulses of light along it. Below
 * zero, the point is on no path and shines steadily at brightness -w.
 */
export const STRIDE = 4;

type Rng = () => number;
type Put = (x: number, y: number, z: number, w: number) => void;
type Vec3 = [number, number, number];

/** Deterministic, so a shape is identical on every visit. */
function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Roughly normal, within ±1.5 × amount. */
const jitter = (rng: Rng, amount: number) =>
  (rng() + rng() + rng() - 1.5) * amount;

/** Splits `count` by weight; the parts always add up to it. */
function budget(count: number, weights: number[]): number[] {
  const total = weights.reduce((a, b) => a + b, 0);
  const parts = weights.map((w) => Math.floor((w / total) * count));
  parts[0] += count - parts.reduce((a, b) => a + b, 0);
  return parts;
}

function direction(rng: Rng): Vec3 {
  const theta = rng() * Math.PI * 2;
  const y = 2 * rng() - 1;
  const ring = Math.sqrt(1 - y * y);
  return [ring * Math.cos(theta), y, ring * Math.sin(theta)];
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/* ── Paths ───────────────────────────────────────────────────────────────── */

/** A straight piece of a line, and w at each end. */
type Segment = [a: Vec3, b: Vec3, wa: number, wb: number];

/** A line through points, shining steadily. */
function line(points: Vec3[], brightness: number): Segment[] {
  return points
    .slice(1)
    .map((p, i) => [points[i], p, -brightness, -brightness]);
}

/** A path through points, for pulses to run along from the first to the last. */
function path(points: Vec3[], start: number, span = 0.6): Segment[] {
  const lengths = points
    .slice(1)
    .map((p, i) => Math.hypot(...p.map((v, k) => v - points[i][k])));
  const total = lengths.reduce((a, b) => a + b, 0) || 1;
  let done = 0;
  return lengths.map((length, i) => {
    const from = done / total;
    done += length;
    return [
      points[i],
      points[i + 1],
      start + from * span,
      start + (done / total) * span,
    ];
  });
}

/** Scatters `n` points evenly by length over a set of segments. */
function draw(
  put: Put,
  n: number,
  rng: Rng,
  segments: Segment[],
  spread = 0,
): void {
  const reach: number[] = [];
  let total = 0;
  for (const [a, b] of segments) {
    total += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    reach.push(total);
  }
  for (let k = 0; k < n; k++) {
    const at = rng() * total;
    let lo = 0;
    let hi = segments.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (reach[mid] < at) lo = mid + 1;
      else hi = mid;
    }
    const [a, b, wa, wb] = segments[lo];
    const t = rng();
    const w = mix(wa, wb, t);
    put(
      mix(a[0], b[0], t) + jitter(rng, spread),
      mix(a[1], b[1], t) + jitter(rng, spread),
      mix(a[2], b[2], t) + jitter(rng, spread),
      w < 0 ? w : w % 1,
    );
  }
}

/** The outline of a rounded rectangle in the x–y plane. */
function roundedRect(
  cx: number,
  cy: number,
  z: number,
  halfW: number,
  halfH: number,
  radius: number,
): Vec3[] {
  const points: Vec3[] = [];
  const corners: [number, number, number][] = [
    [1, 1, 0],
    [-1, 1, 1],
    [-1, -1, 2],
    [1, -1, 3],
  ];
  for (const [sx, sy, quarter] of corners)
    for (let i = 0; i <= 6; i++) {
      const a = (quarter + i / 6) * (Math.PI / 2);
      points.push([
        cx + sx * (halfW - radius) + Math.cos(a) * radius,
        cy + sy * (halfH - radius) + Math.sin(a) * radius,
        z,
      ]);
    }
  points.push(points[0]);
  return points;
}

/* ── scatter ─────────────────────────────────────────────────────────────── */
/**
 * The opening: space particles. Stars all around, and a slow two-armed drift
 * of them gathered where the page has room.
 */
function scatter(put: Put, count: number, rng: Rng) {
  const [nStars, nArms, nCore] = budget(count, [44, 47, 9]);

  for (let k = 0; k < nStars; k++) {
    const [x, y, z] = direction(rng);
    const r = 3.4 + rng() * 3.6;
    put(x * r, y * r * 0.62, z * r, -(0.35 + rng() * 0.85));
  }

  for (let k = 0; k < nArms; k++) {
    const u = Math.pow(rng(), 0.62);
    const r = 0.3 + u * 3.3;
    // a logarithmic spiral, looser toward the rim
    const angle =
      (k % 2) * Math.PI +
      Math.log(r / 0.3) * 1.75 +
      jitter(rng, 0.34 + u * 0.34);
    put(
      Math.cos(angle) * r + jitter(rng, 0.12),
      jitter(rng, 0.2 * (1 - u) + 0.07),
      Math.sin(angle) * r + jitter(rng, 0.12),
      -(0.95 - u * 0.4),
    );
  }

  for (let k = 0; k < nCore; k++) {
    const [x, y, z] = direction(rng);
    const r = 0.62 * Math.pow(rng(), 1.5);
    put(x * r, y * r * 0.6, z * r, -0.9);
  }
}

/* ── brain ───────────────────────────────────────────────────────────────── */
/**
 * Cerebrum with folds and a fissure down the middle, cerebellum, brainstem,
 * and a web of axons inside for the firing to run along. Points favour the
 * crests of the folds, which is what makes it read as a brain and not an egg.
 */
function brain(put: Put, count: number, rng: Rng) {
  const [nCortex, nCerebellum, nStem, nSomas, nAxons] = budget(
    count,
    [58, 12, 4, 6, 20],
  );
  // half-axes: longest front to back
  const RX = 1.3;
  const RY = 1.06;
  const RZ = 1.62;

  for (let k = 0; k < nCortex; k++) {
    let sx = 0;
    let sy = 0;
    let sz = 0;
    let fold = 0;
    for (let tries = 0; tries < 6; tries++) {
      [sx, sy, sz] = direction(rng);
      fold =
        Math.sin(sx * 8.5) * Math.sin(sy * 7) * Math.sin(sz * 8) * 0.085 +
        Math.sin(sx * 15 + sz * 12) * Math.cos(sy * 13) * 0.034;
      if (rng() < 0.16 + Math.max(0, fold + 0.018) * 14) break;
    }
    sx += (sx >= 0 ? 1 : -1) * 0.075; // the fissure
    const r = 1 + fold;
    const taper = 1 - 0.15 * Math.max(0, sz);
    const flat = sy < 0 ? 0.8 : 1;
    put(
      sx * RX * r * taper + jitter(rng, 0.012),
      sy * RY * r * flat + jitter(rng, 0.012),
      sz * RZ * r + jitter(rng, 0.012),
      -(0.62 + Math.max(0, fold) * 5),
    );
  }

  for (let k = 0; k < nCerebellum; k++) {
    const [x, y, z] = direction(rng);
    const ridge = 1 + Math.sin(y * 26) * 0.05;
    put(
      x * 0.66 * ridge,
      -0.74 + y * 0.36 * ridge,
      -1.02 + z * 0.5 * ridge,
      -0.7,
    );
  }

  for (let k = 0; k < nStem; k++) {
    const t = rng();
    const a = rng() * Math.PI * 2;
    const r = (0.19 - t * 0.06) * Math.sqrt(rng());
    put(
      Math.cos(a) * r,
      -0.7 - t * 0.95,
      -0.5 + t * 0.16 + Math.sin(a) * r * 0.4,
      t,
    );
  }

  const somas: Vec3[] = Array.from({ length: 48 }, () => {
    const [x, y, z] = direction(rng);
    const d = 0.32 + rng() * 0.44;
    return [x * RX * d, y * RY * d, z * RZ * d];
  });
  for (let k = 0; k < nSomas; k++) {
    const [x, y, z] = somas[k % somas.length];
    put(
      x + jitter(rng, 0.045),
      y + jitter(rng, 0.045),
      z + jitter(rng, 0.045),
      -1.5,
    );
  }

  const axons = Array.from({ length: 150 }, () => {
    const a = somas[Math.floor(rng() * somas.length)];
    const b = somas[Math.floor(rng() * somas.length)];
    return { a, b, offset: rng() };
  });
  for (let k = 0; k < nAxons; k++) {
    const { a, b, offset } = axons[k % axons.length];
    const t = rng();
    put(
      mix(a[0], b[0], t) + jitter(rng, 0.018),
      mix(a[1], b[1], t) + Math.sin(t * Math.PI) * 0.14,
      mix(a[2], b[2], t) + jitter(rng, 0.018),
      (offset + t * 0.7) % 1,
    );
  }
}

/* ── globe ───────────────────────────────────────────────────────────────── */
/** The routing service's world: land, all 500 airports, and real routes. */
export const GLOBE_RADIUS = 2.2;

function globe(put: Put, count: number, rng: Rng) {
  const R = GLOBE_RADIUS;
  const [nLand, nSea, nAirports, nArcs] = budget(count, [52, 8, 10, 30]);

  // a Fibonacci lattice over the whole sphere, kept where there's land
  const golden = Math.PI * (3 - Math.sqrt(5));
  const lattice = Math.floor(nLand / 0.29);
  let placed = 0;
  for (let k = 0; k < lattice && placed < nLand; k++) {
    const y = 1 - (2 * (k + 0.5)) / lattice;
    const lon = (((((k * golden * 180) / Math.PI) % 360) + 540) % 360) - 180;
    const lat = (Math.asin(y) * 180) / Math.PI;
    if (!isLand(lat, lon)) continue;
    const [px, py, pz] = onSphere(lat, lon);
    put(px * R, py * R, pz * R, -0.85);
    placed++;
  }
  while (placed < nLand) {
    const [x, y, z] = direction(rng);
    const lat = (Math.asin(y) * 180) / Math.PI;
    const lon = (Math.atan2(x, z) * 180) / Math.PI;
    if (!isLand(lat, lon)) continue;
    put(x * R, y * R, z * R, -0.85);
    placed++;
  }

  // a faint scatter over the whole ball, so the sea has a surface too
  for (let k = 0; k < nSea; k++) {
    const [x, y, z] = direction(rng);
    put(x * R, y * R, z * R, -0.34);
  }

  // airports, with more points the more routes they have
  const reach: number[] = [];
  let total = 0;
  for (const out of routesFrom)
    reach.push((total += 2 + Math.sqrt(out.length)));
  for (let k = 0; k < nAirports; k++) {
    const at = ((k + rng()) / nAirports) * total;
    let i = Math.floor((k / nAirports) * reach.length * 0.5);
    while (i > 0 && reach[i - 1] >= at) i--;
    while (reach[i] < at) i++;
    const [x, y, z] = airportPoints[i];
    const s = R * 1.006;
    put(
      x * s + jitter(rng, 0.011),
      y * s + jitter(rng, 0.011),
      z * s + jitter(rng, 0.011),
      -1.25,
    );
  }

  const arcs = showcaseRoutes(90).map(([from, to]) => {
    const a = airportPoints[from];
    const b = airportPoints[to];
    const length = Math.acos(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]);
    return { a, b, length, offset: rng() };
  });
  const arcTotal = arcs.reduce((sum, arc) => sum + arc.length, 0);
  let left = nArcs;
  arcs.forEach(({ a, b, length, offset }, i) => {
    const n =
      i === arcs.length - 1
        ? left
        : Math.min(left, Math.round((length / arcTotal) * nArcs));
    left -= n;
    for (let k = 0; k < n; k++) {
      const t = (k + rng()) / n;
      const [x, y, z] = arcPoint(a, b, t);
      put(x * R, y * R, z * R, (offset + t * 0.8) % 1);
    }
  });
}

/* ── chip ────────────────────────────────────────────────────────────────── */
/**
 * A packaged FPGA on a circuit board. The die is a grid of logic blocks with
 * two hard-block columns (block RAM and DSP) running its full height, the way
 * real floorplans are laid out. Gull-wing leads step down each side of the
 * package, traces fan out across the board to vias, and a decoupling cap sits
 * in each corner the traces leave empty.
 *
 * It lies flat in the x–z plane, so its pose tilts it toward the camera.
 */
function chip(put: Put, count: number, rng: Rng) {
  // half-widths and heights
  const BOARD = 2.2;
  const PKG = 0.98;
  const DIE = 0.6;
  const Y_BOARD = -0.3;
  const Y_PKG_LOW = -0.2;
  const Y_PKG_TOP = 0.05;
  const Y_DIE = 0.09;
  const PINS = 12; // per side
  const FOOT = PKG + 0.34; // where a lead lands on the board
  const LIMIT = BOARD - 0.16; // traces stop short of the edge

  // [outward x, outward z, along x, along z] for each side of the square
  const SIDES: [number, number, number, number][] = [
    [1, 0, 0, 1],
    [-1, 0, 0, 1],
    [0, 1, 1, 0],
    [0, -1, 1, 0],
  ];

  /* Every trace runs straight out, jogs 45° away from the side's centre line,
   * then runs straight out again. The jog starts at the same distance for
   * every pin on a side and grows with the pin's distance from centre, so the
   * diagonals stay parallel and the traces fan out without crossing. A jog
   * changes `along` and `out` by the same amount, so a trace never leaves its
   * side's quarter of the board and never meets another side's traces. */
  const leads: Segment[] = [];
  const traces: Segment[] = [];
  const vias: Vec3[] = [];
  const yMid = (Y_PKG_LOW + Y_PKG_TOP) / 2;

  for (const [ox, oz, ax, az] of SIDES) {
    const at = (o: number, a: number, y: number): Vec3 => [
      ox * o + ax * a,
      y,
      oz * o + az * a,
    ];
    const straight = 0.06 + rng() * 0.12; // per side, which keeps the fan clean

    for (let j = 0; j < PINS; j++) {
      const t = (((j + 0.5) / PINS) * 2 - 1) * PKG * 0.86;

      // gull-wing: out of the wall, down to the board, a short foot
      leads.push(
        ...line(
          [
            at(PKG, t, yMid),
            at(PKG + 0.12, t, yMid),
            at(PKG + 0.22, t, Y_BOARD),
            at(FOOT, t, Y_BOARD),
          ],
          0.85,
        ),
      );

      if (rng() < 0.15) continue; // not every pin is routed

      const fromCentre = Math.abs(j + 0.5 - PINS / 2) - 0.5;
      const jog = 0.05 + fromCentre * 0.085;
      const side = t >= 0 ? jog : -jog;
      const o1 = FOOT + straight;
      const o2 = o1 + jog;
      const end = at(
        Math.min(LIMIT, o2 + 0.08 + rng() * 0.55),
        t + side,
        Y_BOARD,
      );
      const route = [
        at(FOOT, t, Y_BOARD),
        at(o1, t, Y_BOARD),
        at(o2, t + side, Y_BOARD),
        end,
      ];
      // half the signals run in, half run out
      traces.push(...path(j % 2 ? route : route.reverse(), rng()));
      vias.push(end);
    }
  }

  // The die: logic blocks on an 8×8 grid, except columns 2 and 5, which are
  // hard blocks spanning the full height. Sampled by area, so it's even.
  const GRID = 8;
  const pitch = (DIE * 2) / GRID;
  const cells: [cx: number, cz: number, hx: number, hz: number][] = [];
  for (let col = 0; col < GRID; col++) {
    const cx = -DIE + pitch * (col + 0.5);
    if (col === 2 || col === 5)
      cells.push([cx, 0, pitch * 0.16, DIE - pitch * 0.22]);
    else
      for (let row = 0; row < GRID; row++)
        cells.push([
          cx,
          -DIE + pitch * (row + 0.5),
          pitch * 0.24,
          pitch * 0.24,
        ]);
  }
  const area = cells.map(([, , hx, hz]) => hx * hz);
  const totalArea = area.reduce((a, b) => a + b, 0);

  const channels: Segment[] = [];
  for (let k = 0; k <= GRID; k++) {
    const c = -DIE + pitch * k;
    channels.push(
      [[c, Y_DIE, -DIE], [c, Y_DIE, DIE], -0.7, -0.7],
      [[-DIE, Y_DIE, c], [DIE, Y_DIE, c], -0.7, -0.7],
    );
  }

  const [
    nOutline,
    nHoles,
    nRim,
    nWalls,
    nLid,
    nFabric,
    nChannels,
    nLeads,
    nTraces,
    nVias,
    nCaps,
  ] = budget(count, [6, 2, 8, 6, 2, 11, 4, 14, 34, 9, 4]);

  const square = (n: number, half: number, w: number, y: () => number) => {
    for (let k = 0; k < n; k++) {
      const [ox, oz, ax, az] = SIDES[k % 4];
      const a = (rng() * 2 - 1) * half;
      put(ox * half + ax * a, y(), oz * half + az * a, w);
    }
  };
  square(nOutline, BOARD, -0.8, () => Y_BOARD);
  square(nRim, PKG, -1.15, () => Y_PKG_TOP);
  square(nWalls, PKG, -0.55, () => mix(Y_PKG_LOW, Y_PKG_TOP, rng()));

  // a mounting hole in each corner
  for (let k = 0; k < nHoles; k++) {
    const cx = (k & 1 ? 1 : -1) * (BOARD - 0.26);
    const cz = (k & 2 ? 1 : -1) * (BOARD - 0.26);
    const a = rng() * Math.PI * 2;
    put(cx + Math.cos(a) * 0.1, Y_BOARD, cz + Math.sin(a) * 0.1, -0.8);
  }

  for (let k = 0; k < nLid; k++)
    put((rng() * 2 - 1) * PKG, Y_PKG_TOP, (rng() * 2 - 1) * PKG, -0.3);

  for (let k = 0; k < nFabric; k++) {
    let at = rng() * totalArea;
    let c = 0;
    while (c < cells.length - 1 && at > area[c]) at -= area[c++];
    const [cx, cz, hx, hz] = cells[c];
    put(
      cx + (rng() * 2 - 1) * hx,
      Y_DIE + jitter(rng, 0.006),
      cz + (rng() * 2 - 1) * hz,
      -1,
    );
  }

  draw(put, nChannels, rng, channels);
  draw(put, nLeads, rng, leads, 0.006);
  draw(put, nTraces, rng, traces, 0.005);

  // vias: a ring with a bright centre where each trace ends
  for (let k = 0; k < nVias; k++) {
    const [x, y, z] = vias[k % vias.length];
    const a = rng() * Math.PI * 2;
    const r = rng() < 0.7 ? 0.048 : 0.015 * Math.sqrt(rng());
    put(x + Math.cos(a) * r, y, z + Math.sin(a) * r, -1.2);
  }

  // caps: small raised boxes, long side across the corner's diagonal
  for (let k = 0; k < nCaps; k++) {
    const cx = k & 1 ? 1.5 : -1.5;
    const cz = k & 2 ? 1.5 : -1.5;
    const HX = 0.15;
    const HZ = 0.075;
    const top = rng() < 0.5;
    const u = rng() * 2 - 1;
    const v = rng() < 0.5 ? -1 : 1;
    const [x, z] = top
      ? [u * HX, (rng() * 2 - 1) * HZ]
      : rng() < 0.5
        ? [u * HX, v * HZ]
        : [v * HX, u * HZ];
    const dx = Math.sign(cx) * Math.SQRT1_2;
    const dz = Math.sign(cz) * Math.SQRT1_2;
    put(
      cx - x * dz + z * dx,
      Y_BOARD + (top ? 0.09 : rng() * 0.09),
      cz + x * dx + z * dz,
      -0.9,
    );
  }
}

/* ── rocket ──────────────────────────────────────────────────────────────── */
/** Launch vehicle: hull, nose cone, four fins, panel bands, exhaust. */
function rocket(put: Put, count: number, rng: Rng) {
  const [nHull, nNose, nFins, nPlume, nBands] = budget(
    count,
    [32, 15, 14, 24, 15],
  );
  const R = 0.62;
  const LOW = -1.25;
  const HIGH = 1.05;

  for (let k = 0; k < nHull; k++) {
    const a = rng() * Math.PI * 2;
    const r = R + jitter(rng, 0.03);
    put(Math.cos(a) * r, mix(LOW, HIGH, rng()), Math.sin(a) * r, -0.6);
  }

  for (let k = 0; k < nNose; k++) {
    const a = rng() * Math.PI * 2;
    const u = Math.sqrt(rng()); // toward the base, so the tip stays sharp
    const r = R * Math.pow(u, 0.8);
    put(Math.cos(a) * r, HIGH + (1 - u) * 1.5, Math.sin(a) * r, -0.7);
  }

  // each fin is a triangle: inner top, inner bottom, outer bottom
  for (let k = 0; k < nFins; k++) {
    const a = ((k % 4) / 4) * Math.PI * 2;
    let u = rng();
    let v = rng();
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const w = 1 - u - v;
    const r = w * R + u * R + v * 1.5;
    const y = w * -0.15 + u * LOW + v * (LOW - 0.45);
    const side = jitter(rng, 0.02);
    put(
      Math.cos(a) * r - Math.sin(a) * side,
      y,
      Math.sin(a) * r + Math.cos(a) * side,
      -0.85,
    );
  }

  for (let k = 0; k < nPlume; k++) {
    const d = Math.pow(rng(), 0.65);
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * (0.34 + d * 0.8);
    put(
      Math.cos(a) * r,
      LOW - d * 2.4,
      Math.sin(a) * r,
      (d * 0.8 + Math.floor(rng() * 4) * 0.25) % 1,
    );
  }

  for (let k = 0; k < nBands; k++) {
    const a = rng() * Math.PI * 2;
    const y = [HIGH, 0.72, 0.1, -0.62, LOW][k % 5];
    put(
      Math.cos(a) * (R + 0.04),
      y + jitter(rng, 0.014),
      Math.sin(a) * (R + 0.04),
      -1.2,
    );
  }
}

/* ── handset ─────────────────────────────────────────────────────────────── */
/**
 * A travel app on a phone: a street map with a route on it, a pin standing
 * where the route ends, and a result card with its button underneath.
 */
function handset(put: Put, count: number, rng: Rng) {
  const HW = 1.02;
  const HH = 2.08;
  const DEPTH = 0.2;
  const SCREEN = 0.012; // just proud of the glass
  const PIN: Vec3 = [0.3, 0.98, SCREEN];

  const [nBody, nBezel, nStreets, nRoute, nPin, nRipple, nCard] = budget(
    count,
    [27, 9, 19, 7, 17, 7, 14],
  );

  const front = roundedRect(0, 0, 0, HW, HH, 0.3);
  const back = roundedRect(0, 0, -DEPTH, HW, HH, 0.3);
  draw(
    put,
    nBody,
    rng,
    [
      ...line(front, 1.1),
      ...line(back, 0.7),
      // side buttons
      ...line(
        [
          [HW + 0.03, 1.0, -DEPTH / 2],
          [HW + 0.03, 0.5, -DEPTH / 2],
        ],
        1,
      ),
      ...line(
        [
          [-HW - 0.03, 1.15, -DEPTH / 2],
          [-HW - 0.03, 0.85, -DEPTH / 2],
        ],
        1,
      ),
    ],
    0.01,
  );
  draw(
    put,
    nBezel,
    rng,
    [
      ...line(roundedRect(0, 0, 0, HW - 0.1, HH - 0.1, 0.22), 0.6),
      ...line(roundedRect(0, HH - 0.27, SCREEN, 0.2, 0.05, 0.05), 0.8),
    ],
    0.004,
  );

  // Streets: two sets of parallel lines at an angle, clipped to the map
  const MAP = { x: HW - 0.13, low: -0.42, high: HH - 0.42 };
  const streets: Segment[] = [];
  const tilt = 0.42;
  for (const angle of [tilt, tilt + Math.PI / 2])
    for (let k = -7; k <= 7; k++) {
      const offset = k * 0.36 + (k % 3) * 0.05;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const px = -dy * offset;
      const py = 0.6 + dx * offset;
      // the stretch of this line inside the map rectangle
      let t0 = -4;
      let t1 = 4;
      for (const [p, d, lo, hi] of [
        [px, dx, -MAP.x, MAP.x],
        [py, dy, MAP.low, MAP.high],
      ]) {
        const a = (lo - p) / d;
        const b = (hi - p) / d;
        t0 = Math.max(t0, Math.min(a, b));
        t1 = Math.min(t1, Math.max(a, b));
      }
      if (t1 - t0 < 0.1) continue;
      streets.push([
        [px + dx * t0, py + dy * t0, SCREEN],
        [px + dx * t1, py + dy * t1, SCREEN],
        -0.42,
        -0.42,
      ]);
    }
  draw(put, nStreets, rng, streets, 0.004);

  // the route follows the street grid to the pin
  const along = (from: Vec3, length: number, angle: number): Vec3 => [
    from[0] + Math.cos(angle) * length,
    from[1] + Math.sin(angle) * length,
    SCREEN + 0.02,
  ];
  const r1 = along(PIN, -0.55, tilt);
  const r2 = along(r1, -0.6, tilt + Math.PI / 2);
  const r3 = along(r2, -0.45, tilt);
  draw(put, nRoute, rng, path([r3, r2, r1, PIN], 0, 0.95), 0.012);

  // the pin: a teardrop standing on the map, with a ring for its eye
  const top = 0.62;
  const radius = 0.27;
  for (let k = 0; k < nPin; k++) {
    const a = rng() * Math.PI * 2;
    if (k % 5 === 0) {
      put(
        PIN[0] + Math.cos(a) * 0.11,
        PIN[1] + top + Math.sin(a) * 0.11,
        PIN[2] + 0.36 + 0.25,
        -1.5,
      );
      continue;
    }
    // a sphere above, tapering to the tip below
    const h = rng();
    const y = h * (top + radius);
    const r =
      y > top - 0.1
        ? Math.sqrt(Math.max(0, radius * radius - (y - top) * (y - top)))
        : radius * 0.93 * Math.pow(y / (top - 0.1), 0.8);
    put(
      PIN[0] + Math.cos(a) * r,
      PIN[1] + y,
      PIN[2] + 0.36 * Math.min(1, y / 0.3) + Math.sin(a) * r,
      -1.15,
    );
  }

  for (let k = 0; k < nRipple; k++) {
    const ring = k % 3;
    const a = rng() * Math.PI * 2;
    const r = 0.12 + ring * 0.13;
    put(
      PIN[0] + Math.cos(a) * r,
      PIN[1] + Math.sin(a) * r * 0.8,
      PIN[2] + 0.004,
      0.1 + ring * 0.3,
    );
  }

  const text = (y: number, from: number, to: number): Segment => [
    [from, y, SCREEN],
    [to, y, SCREEN],
    -0.8,
    -0.8,
  ];
  draw(
    put,
    nCard,
    rng,
    [
      ...line(roundedRect(0, -1.17, SCREEN, 0.84, 0.62, 0.1), 0.8),
      text(-0.77, -0.68, 0.1),
      text(-0.93, -0.68, -0.18),
      text(-0.77, 0.42, 0.68),
      ...line(roundedRect(0, -1.45, SCREEN, 0.68, 0.17, 0.08), 1),
      text(-1.41, -0.6, 0.6),
      text(-1.45, -0.6, 0.6),
      text(-1.49, -0.6, 0.6),
    ],
    0.006,
  );
}

/* ── dna ─────────────────────────────────────────────────────────────────── */
/** A double helix: two backbones half a turn apart, base pairs between them. */
function dna(put: Put, count: number, rng: Rng) {
  const [nBackbone, nRungs, nHalo] = budget(count, [46, 46, 8]);
  const R = 0.78;
  const TURNS = 3.1;
  const HEIGHT = 5;
  const RUNGS = 34;

  const strand = (t: number, offset: number): Vec3 => {
    const a = t * TURNS * Math.PI * 2 + offset;
    return [Math.cos(a) * R, (t - 0.5) * HEIGHT, Math.sin(a) * R];
  };

  for (let k = 0; k < nBackbone; k++) {
    const t = rng();
    const second = k % 2 === 1;
    const [x, y, z] = strand(t, second ? Math.PI : 0);
    put(
      x + jitter(rng, 0.034),
      y + jitter(rng, 0.034),
      z + jitter(rng, 0.034),
      // the two strands run in opposite directions, as they do in DNA
      ((second ? 1 - t : t) * 2) % 1,
    );
  }

  for (let k = 0; k < nRungs; k++) {
    const t = ((k % RUNGS) + 0.5) / RUNGS;
    const a = strand(t, 0);
    const b = strand(t, Math.PI);
    // a gap in the middle, so the two bases read as a pair
    let u = rng() * 0.88;
    if (u > 0.44) u += 0.12;
    put(
      mix(a[0], b[0], u),
      mix(a[1], b[1], u) + jitter(rng, 0.012),
      mix(a[2], b[2], u),
      -0.75,
    );
  }

  for (let k = 0; k < nHalo; k++) {
    const a = rng() * Math.PI * 2;
    const r = R * (1.35 + rng() * 1.3);
    put(Math.cos(a) * r, (rng() - 0.5) * HEIGHT * 1.05, Math.sin(a) * r, -0.35);
  }
}

/* ── knight ──────────────────────────────────────────────────────────────── */

/** A Staunton knight: a carved head on a turned base. */
function knight(put: Put, count: number, rng: Rng) {
  const [nHead, nEdge, nMane, nFace, nBase, nRings] = budget(
    count,
    [36, 13, 8, 6, 21, 16],
  );
  const outline = smoothOutline(KNIGHT_OUTLINE, 4);

  // Distance to the outline, positive inside, on a grid so each point is a
  // lookup instead of a walk around the whole curve.
  const COLS = 54;
  const ROWS = 70;
  const X0 = -1.08;
  const Y0 = -1;
  const CELL = 0.036;
  const grid = new Float32Array(COLS * ROWS);
  const xs = Float64Array.from(outline, (p) => p[0]);
  const ys = Float64Array.from(outline, (p) => p[1]);
  for (let row = 0; row < ROWS; row++)
    for (let col = 0; col < COLS; col++) {
      const x = X0 + col * CELL;
      const y = Y0 + row * CELL;
      let nearest = Infinity;
      let inside = false;
      for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
        const ax = xs[j];
        const ay = ys[j];
        const bx = xs[i];
        const by = ys[i];
        const dx = bx - ax;
        const dy = by - ay;
        let t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy);
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = x - ax - t * dx;
        const ey = y - ay - t * dy;
        const d = ex * ex + ey * ey;
        if (d < nearest) nearest = d;
        if (by > y !== ay > y && x < (dx * (y - by)) / dy + bx)
          inside = !inside;
      }
      grid[row * COLS + col] = (inside ? 1 : -1) * Math.sqrt(nearest);
    }
  const depthInside = (x: number, y: number) => {
    const gx = Math.min(COLS - 1.001, Math.max(0, (x - X0) / CELL));
    const gy = Math.min(ROWS - 1.001, Math.max(0, (y - Y0) / CELL));
    const col = Math.floor(gx);
    const at = Math.floor(gy) * COLS + col;
    const u = gx - col;
    return mix(
      mix(grid[at], grid[at + 1], u),
      mix(grid[at + COLS], grid[at + COLS + 1], u),
      gy - Math.floor(gy),
    );
  };
  /** Half the head's thickness: rounded at the edge, thicker at the neck. */
  const thickness = (x: number, y: number) => {
    const round = 1 - Math.min(1, Math.max(0, depthInside(x, y)) / 0.34);
    const neck = mix(0.5, 0.27, Math.min(1, Math.max(0, (y + 0.95) / 1.6)));
    return neck * Math.sqrt(1 - round * round);
  };

  for (let k = 0; k < nHead; k++) {
    let x = 0;
    let y = 0;
    do {
      x = mix(-1.04, 0.78, rng());
      y = mix(-0.95, 1.4, rng());
    } while (depthInside(x, y) < 0);
    put(x, y, thickness(x, y) * (k % 2 ? 1 : -1), -0.6);
  }

  // the silhouette, which carries the likeness
  const edge: Segment[] = outline
    .slice(0, -4) // open along the bottom, where the base takes over
    .map((p, i) => [
      [p[0], p[1], 0],
      [outline[i + 1][0], outline[i + 1][1], 0],
      -1.15,
      -1.15,
    ]);
  draw(put, nEdge, rng, edge, 0.014);

  /** Lines carved into both cheeks. */
  const carve = (n: number, lines: [number, number][][]) => {
    const flat = lines.flatMap((points) =>
      line(
        points.map(([x, y]): Vec3 => [x, y, 0]),
        1.25,
      ),
    );
    let side = 1;
    draw(
      (x, y, _, w) => {
        side = -side;
        put(x, y, (thickness(x, y) + 0.012) * side, w);
      },
      n,
      rng,
      flat,
      0.008,
    );
  };

  // locks of mane, swept back from the crest
  carve(
    nMane,
    [
      [0.02, 0.98, -0.1, 0.72],
      [0.26, 0.86, 0.06, 0.58],
      [0.44, 0.66, 0.2, 0.4],
      [0.56, 0.42, 0.3, 0.18],
      [0.63, 0.14, 0.36, -0.06],
      [0.66, -0.16, 0.38, -0.32],
      [0.65, -0.46, 0.38, -0.56],
    ].map(([x1, y1, x2, y2]) =>
      [0, 0.25, 0.5, 0.75, 1].map((t): [number, number] => [
        mix(x1, x2, t) + Math.sin(t * Math.PI) * 0.05,
        mix(y1, y2, t) - Math.sin(t * Math.PI) * 0.05,
      ]),
    ),
  );

  const circle = (cx: number, cy: number, r: number, from = 0, to = 1) =>
    Array.from({ length: 13 }, (_, i): [number, number] => {
      const a = mix(from, to, i / 12) * Math.PI * 2;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    });
  carve(nFace, [
    circle(-0.52, 0.66, 0.05), // eye
    circle(-0.9, 0.2, 0.03), // nostril
    circle(-0.3, 0.46, 0.27, 0.74, 1.06), // cheek
    [
      [-0.96, 0.08],
      [-0.8, 0.06],
      [-0.66, 0.1],
    ], // mouth
    [
      [-0.62, 0.8],
      [-0.52, 0.76],
      [-0.42, 0.68],
    ], // brow
  ]);

  // the turned base: height and radius down the profile
  const profile: [y: number, r: number][] = [
    [-0.93, 0.7],
    [-1.0, 0.8],
    [-1.08, 0.8],
    [-1.14, 0.68],
    [-1.3, 0.76],
    [-1.44, 0.98],
    [-1.52, 1.1],
    [-1.7, 1.12],
    [-1.76, 1.06],
  ];
  const walls = profile.slice(1).map(([y, r], i) => {
    const [y0, r0] = profile[i];
    return { y0, r0, y, r, area: Math.hypot(y - y0, r - r0) * (r + r0) };
  });
  const wallArea = walls.reduce((sum, w) => sum + w.area, 0);
  for (let k = 0; k < nBase; k++) {
    let at = rng() * wallArea;
    let i = 0;
    while (i < walls.length - 1 && at > walls[i].area) at -= walls[i++].area;
    const w = walls[i];
    const t = rng();
    const a = rng() * Math.PI * 2;
    const r = mix(w.r0, w.r, t);
    put(Math.cos(a) * r, mix(w.y0, w.y, t), Math.sin(a) * r, -0.5);
  }
  for (let k = 0; k < nRings; k++) {
    const [y, r] = profile[1 + (k % (profile.length - 1))];
    const a = rng() * Math.PI * 2;
    put(Math.cos(a) * r, y + jitter(rng, 0.008), Math.sin(a) * r, -1.05);
  }
}

/* ── Building ────────────────────────────────────────────────────────────── */

const BUILDERS: Record<
  ShapeKey,
  { seed: number; build: (put: Put, count: number, rng: Rng) => void }
> = {
  scatter: { seed: 1, build: scatter },
  brain: { seed: 6, build: brain },
  globe: { seed: 5, build: globe },
  chip: { seed: 10, build: chip },
  rocket: { seed: 2, build: rocket },
  handset: { seed: 8, build: handset },
  dna: { seed: 7, build: dna },
  knight: { seed: 4, build: knight },
};

/** Which slot each rank goes to. One order for every shape, so ranks line up. */
let slots: Uint16Array | null = null;

function slotOrder(count: number): Uint16Array {
  if (slots?.length === count) return slots;
  const rng = mulberry32(99991);
  slots = Uint16Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  return slots;
}

/**
 * Builds a shape. Points are ranked top to bottom, and the same rank lands in
 * the same slot in every shape, so a morph carries each point to a similar
 * height instead of across the whole figure. The slots themselves are
 * shuffled, so drawing only the first half still draws the whole shape, thinner.
 */
export function buildShape(key: ShapeKey, count: number): Float32Array {
  const raw = new Float32Array(count * STRIDE);
  let i = 0;
  const put: Put = (x, y, z, w) => {
    if (i >= raw.length) return;
    raw[i++] = x;
    raw[i++] = y;
    raw[i++] = z;
    raw[i++] = w;
  };
  const { seed, build } = BUILDERS[key];
  build(put, count, mulberry32(seed * 7919));
  if (i !== raw.length)
    throw new Error(`${key} made ${i / STRIDE} points, not ${count}`);

  // rank by height band, then by angle around the vertical axis
  let low = Infinity;
  let high = -Infinity;
  for (let p = 1; p < raw.length; p += STRIDE) {
    if (raw[p] < low) low = raw[p];
    if (raw[p] > high) high = raw[p];
  }
  const ranks = new Uint32Array(count);
  for (let p = 0; p < count; p++) {
    const y = raw[p * STRIDE + 1];
    const angle = Math.atan2(raw[p * STRIDE + 2], raw[p * STRIDE]);
    const band = Math.min(31, Math.floor(((high - y) / (high - low)) * 32));
    const turn = Math.min(
      2047,
      Math.floor((angle / (2 * Math.PI) + 0.5) * 2048),
    );
    // 5 bits of band, 11 of angle, 16 of index
    ranks[p] = ((band << 27) | (turn << 16) | p) >>> 0;
  }
  ranks.sort();

  const out = new Float32Array(raw.length);
  const order = slotOrder(count);
  for (let rank = 0; rank < count; rank++) {
    const from = (ranks[rank] & 0xffff) * STRIDE;
    const to = order[rank] * STRIDE;
    for (let k = 0; k < STRIDE; k++) out[to + k] = raw[from + k];
  }
  return out;
}

/** Per point, shared by every shape: a random number and its rank, 0 to 1. */
export function pointSeeds(count: number): Float32Array {
  const rng = mulberry32(424243);
  const order = slotOrder(count);
  const out = new Float32Array(count * 2);
  for (let rank = 0; rank < count; rank++) {
    out[order[rank] * 2] = rng();
    out[order[rank] * 2 + 1] = rank / count;
  }
  return out;
}
