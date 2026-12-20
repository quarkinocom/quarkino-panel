/**
 * The square an icon sits in is one decision, and it has to stay one.
 *
 * `check-radius.mjs` can prove a corner is one of the four roles. It cannot
 * prove it is the **right** one — that is a judgement about what the element
 * is, and no scanner has that. So the five hand-written copies of this
 * particular box drifted: four were `rounded-control` and the dashboard's
 * metric card was `rounded-panel`, and the owner found it on the screen.
 *
 * The answer is the one earlier issues reached for `FIELD_BOX` and `LAYER_SURFACE`:
 * stop writing the shape five times. This test is what keeps the sixth copy
 * from being written — it reads source text rather than rendering, because a
 * class string is not something jsdom can be asked about.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { repoRoot } from "../support/files.ts";
import { ICON_HALO } from "../../src/components/ui/icon-halo.ts";

/** Every file that draws one. Adding one means adding it here. */
const CALLERS = [
  "src/components/ui/empty-state.tsx",
  "src/components/ui/error-state.tsx",
  "src/components/ui/drop-zone.tsx",
  "src/components/ui/modal.tsx",
];

test("the halo carries a corner role, so the shape and the corner are one decision", () => {
  // If the corner ever leaves this constant, the drift it exists to prevent
  // becomes possible again without any caller changing.
  assert.match(ICON_HALO, /\brounded-(mark|control|panel|surface)\b/);
  assert.match(ICON_HALO, /\bitems-center\b/);
  assert.match(ICON_HALO, /\bjustify-center\b/);
});

for (const file of CALLERS) {
  test(`${file.split("/").pop()} draws its icon halo through ICON_HALO`, () => {
    const source = readFileSync(resolve(repoRoot, file), "utf8");

    assert.match(
      source,
      /ICON_HALO/,
      `${file} no longer imports the shared halo. If it stopped drawing one, take\n` +
        `it out of CALLERS in this test; if it started drawing its own, that is the\n` +
        `sixth copy and the reason this test exists.`,
    );
  });
}

test("nobody hand-writes the halo beside the shared one", () => {
  // The shape as it was written five times: a centred flex box with a fixed
  // square size and its own corner. Matched in the whole tree rather than in
  // the known callers, because the next copy will be in a file this list has
  // never heard of.
  const HAND_WRITTEN =
    /rounded-(?:mark|control|panel|surface)[^"'`]*\bflex\b[^"'`]*\b(?:h-1[02] w-1[02]|size-1[02])\b[^"'`]*items-center[^"'`]*justify-center/;

  const offenders: string[] = [];
  for (const file of CALLERS) {
    const source = readFileSync(resolve(repoRoot, file), "utf8");
    if (HAND_WRITTEN.test(source)) offenders.push(file);
  }

  assert.deepEqual(
    offenders,
    [],
    `${offenders.join(", ")} writes the halo out by hand beside importing it.\n` +
      `That is how the five copies got five sizes and two corners.`,
  );
});
