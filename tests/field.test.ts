import assert from "node:assert/strict";
import { test } from "node:test";
import { SHAPE_ORDER } from "../lib/field/order.ts";
import { buildShape, pointSeeds, STRIDE } from "../lib/field/shapes.ts";

const COUNT = 8000;

function bounds(points: Float32Array, upTo = points.length) {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < upTo; i += STRIDE)
    for (let axis = 0; axis < 3; axis++) {
      low[axis] = Math.min(low[axis], points[i + axis]);
      high[axis] = Math.max(high[axis], points[i + axis]);
    }
  return { low, high };
}

for (const key of SHAPE_ORDER)
  test(`${key}: every point is used, finite, and in range`, () => {
    const points = buildShape(key, COUNT); // throws unless it's exactly COUNT
    assert.equal(points.length, COUNT * STRIDE);
    for (let i = 0; i < points.length; i += STRIDE) {
      const [x, y, z, w] = points.subarray(i, i + STRIDE);
      assert.ok(Math.hypot(x, y, z) < 8, `point ${i / STRIDE} is far away`);
      assert.ok(w >= -2 && w <= 1, `point ${i / STRIDE} has w ${w}`);
    }
    assert.deepEqual(buildShape(key, COUNT), points, "the same every time");
  });

for (const key of SHAPE_ORDER)
  test(`${key}: the first 40% of its points still draw the whole shape`, () => {
    // slow machines draw only a prefix, see govern() in lib/field/renderer.ts
    const points = buildShape(key, COUNT);
    const whole = bounds(points);
    const part = bounds(points, COUNT * 0.4 * STRIDE);
    for (let axis = 0; axis < 3; axis++) {
      const size = whole.high[axis] - whole.low[axis];
      const kept = part.high[axis] - part.low[axis];
      assert.ok(kept / size > 0.85, `axis ${axis} kept ${kept / size}`);
    }
  });

test("point seeds stay between 0 and 1", () => {
  const seeds = pointSeeds(COUNT);
  assert.equal(seeds.length, COUNT * 2);
  assert.ok(seeds.every((v) => v >= 0 && v <= 1));
});
