/**
 * Where a sparkline's points land.
 *
 * `.test.ts`, not `.test.tsx`: none of this touches a DOM, and jsdom would not
 * lay out an SVG if it did. What can be *wrong* here is arithmetic — two
 * divisions by zero and a value that is not a number — and every one of them
 * fails the same way in a browser: `NaN` reaches the `points` attribute, the
 * renderer drops the whole path, and the cell is blank with nothing to explain
 * it.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  sparklinePath,
  SPARKLINE_HEIGHT,
  SPARKLINE_WIDTH,
} from "../../src/components/ui/sparkline-path.ts";

const coordinates = (line: string) =>
  line.split(" ").map((pair) => {
    const [x, y] = pair.split(",").map(Number);
    return { x, y };
  });

test("every coordinate is a finite number, for every shape a series can take", () => {
  const series: [string, number[]][] = [
    ["one point", [7]],
    ["two points", [1, 2]],
    ["flat", [4, 4, 4]],
    ["flat at zero", [0, 0, 0]],
    ["descending", [9, 6, 3, 1]],
    ["negative", [-5, -2, -9]],
    ["crossing zero", [-3, 0, 4]],
    ["one usable value among rubbish", [Number.NaN, 12, Number.POSITIVE_INFINITY]],
    ["nothing usable at all", [Number.NaN, Number.POSITIVE_INFINITY]],
  ];

  for (const [name, points] of series) {
    const { line, last } = sparklinePath(points);
    for (const { x, y } of coordinates(line)) {
      assert.ok(Number.isFinite(x), `${name}: x was ${x}`);
      assert.ok(Number.isFinite(y), `${name}: y was ${y}`);
    }
    assert.ok(
      Number.isFinite(last.x) && Number.isFinite(last.y),
      `${name}: endpoint was not finite`,
    );
  }
});

test("a single point does not divide by zero on the way across", () => {
  // `index / (length - 1)` is the division, and one point makes the divisor 0.
  const { line, last } = sparklinePath([42]);
  assert.equal(coordinates(line).length, 1);
  assert.equal(last.x, 0);
});

test("a flat series sits on the middle rule rather than on the floor", () => {
  // The other division by zero — `(value - min) / (max - min)` — and the answer
  // is a decision rather than a fallback: drawing a flat series at the bottom
  // would make "steady at four thousand" and "steady at nothing" the same
  // picture, and they are opposite facts about a record.
  const middle = SPARKLINE_HEIGHT / 2;
  for (const points of [
    [4, 4, 4],
    [0, 0, 0],
    [-7, -7],
  ]) {
    for (const { y } of coordinates(sparklinePath(points).line)) {
      assert.equal(y, middle, `a flat series at ${points[0]} did not sit on the middle rule`);
    }
  }
});

test("the series fills its box on both axes", () => {
  const { line } = sparklinePath([10, 20, 30, 40]);
  const points = coordinates(line);
  assert.equal(points[0].x, 0);
  assert.equal(points[points.length - 1].x, SPARKLINE_WIDTH);

  const ys = points.map((point) => point.y);
  // The extremes stop short of the edge by the padding, so a 1.5px stroke and
  // a 2px endpoint marker are not sliced in half at the maximum.
  assert.ok(Math.min(...ys) > 0, "the maximum touched the top edge");
  assert.ok(Math.max(...ys) < SPARKLINE_HEIGHT, "the minimum touched the bottom edge");
});

test("the larger value is the higher point", () => {
  // SVG's y grows downward, which is the one place this is easy to get exactly
  // backwards and still produce a plausible-looking line.
  const [low, high] = coordinates(sparklinePath([1, 9]).line);
  assert.ok(high.y < low.y, "the larger value was drawn below the smaller one");
});

test("the endpoint is the last point of the line, not a recomputation of it", () => {
  const { line, last } = sparklinePath([3, 8, 5, 11]);
  const points = coordinates(line);
  assert.deepEqual(last, points[points.length - 1]);
});

test("coordinates are rounded, because they are written into a compared baseline", () => {
  const { line } = sparklinePath([1, 2, 3, 4, 5, 6, 7]);
  for (const pair of line.split(" ")) {
    for (const value of pair.split(",")) {
      const decimals = value.split(".")[1];
      assert.ok((decimals?.length ?? 0) <= 2, `${value} carries more than two decimals`);
    }
  }
});
