import assert from "node:assert/strict";
import { test } from "node:test";

import {
  flipSide,
  physicalSide,
  resolveSteps,
  shouldRun,
  type Tour,
  type TourStep,
} from "../../src/lib/help/types.ts";

const tour: Tour = {
  id: "shell",
  version: 2,
  titleKey: "shell.title",
  steps: [],
};

test("a tour runs when it has not been seen, or was seen at an older version", () => {
  assert.equal(shouldRun(tour, []), true);
  assert.equal(shouldRun(tour, [{ tourId: "shell", version: 1 }]), true);
  assert.equal(shouldRun(tour, [{ tourId: "shell", version: 2 }]), false);
  // A version ahead of ours is still "seen": a stored value from a newer build
  // must not make an old tour run again.
  assert.equal(shouldRun(tour, [{ tourId: "shell", version: 3 }]), false);
  assert.equal(shouldRun(tour, [{ tourId: "other", version: 9 }]), true);
});

test("an optional step whose anchor is absent skips silently", () => {
  // Capability filtering: not every operator sees every control, and a step
  // aimed at a button the session cannot see must skip rather than stall.
  const steps: TourStep[] = [
    { target: "a", titleKey: "t", bodyKey: "b" },
    { target: "hidden", titleKey: "t", bodyKey: "b", optional: true },
    { target: "c", titleKey: "t", bodyKey: "b" },
  ];

  const result = resolveSteps(steps, (id) => id !== "hidden");
  assert.deepEqual(
    result.steps.map((step) => step.target),
    ["a", "c"],
  );
  assert.deepEqual(result.missing, []);
});

test("a required step whose anchor is absent is dropped and reported", () => {
  // Dropped, so the tour still runs; reported, because a tour that quietly
  // skips a step it was told to show is a tour nobody knows is broken.
  const steps: TourStep[] = [
    { target: "a", titleKey: "t", bodyKey: "b" },
    { target: "gone", titleKey: "t", bodyKey: "b" },
  ];

  const result = resolveSteps(steps, (id) => id === "a");
  assert.deepEqual(
    result.steps.map((step) => step.target),
    ["a"],
  );
  assert.deepEqual(result.missing, ["gone"]);
});

test("placement is logical, so it lands on the other side in RTL", () => {
  assert.equal(physicalSide("inline-end", "ltr"), "right");
  assert.equal(physicalSide("inline-end", "rtl"), "left");
  assert.equal(physicalSide("inline-start", "rtl"), "right");
  // Block placement does not mirror: a tooltip above a control is above it in
  // every direction.
  assert.equal(physicalSide("block-start", "rtl"), "top");
  assert.equal(physicalSide("block-end", "ltr"), "bottom");
});

test("a side that does not fit flips to its opposite", () => {
  assert.equal(flipSide("top"), "bottom");
  assert.equal(flipSide("left"), "right");
  // Two flips on top of each other: direction decides the side, fit decides
  // whether it survives.
  assert.equal(flipSide(physicalSide("inline-end", "rtl")), "right");
});
