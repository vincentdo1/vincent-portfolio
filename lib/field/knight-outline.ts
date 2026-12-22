/**
 * The knight's head in profile, facing left, as a closed curve. The particle
 * knight and the piece on the chess board are both cut from it.
 */
export const KNIGHT_OUTLINE: [x: number, y: number][] = [
  [-0.6, -0.95],
  [-0.6, -0.72],
  [-0.46, -0.44],
  [-0.22, -0.18],
  [-0.06, 0.04],
  [-0.08, 0.2],
  [-0.24, 0.2],
  [-0.44, 0.08],
  [-0.62, -0.06],
  [-0.78, -0.08],
  [-0.88, 0.0],
  [-0.98, 0.08],
  [-1.02, 0.22],
  [-0.96, 0.36],
  [-0.78, 0.58],
  [-0.62, 0.82],
  [-0.48, 0.98],
  [-0.44, 1.14],
  [-0.42, 1.38],
  [-0.28, 1.24],
  [-0.16, 1.12],
  [0.1, 1.06],
  [0.4, 0.86],
  [0.62, 0.54],
  [0.74, 0.14],
  [0.76, -0.3],
  [0.7, -0.68],
  [0.66, -0.95],
];

/** Rounds a closed set of points into a dense polygon (Catmull-Rom). */
export function smoothOutline(
  points: [number, number][],
  steps: number,
): [number, number][] {
  const n = points.length;
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const p = [-1, 0, 1, 2].map((d) => points[(i + d + n) % n]);
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push(
        [0, 1].map(
          (k) =>
            0.5 *
            (2 * p[1][k] +
              (p[2][k] - p[0][k]) * t +
              (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t +
              (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t * t * t),
        ) as [number, number],
      );
    }
  }
  return out;
}
