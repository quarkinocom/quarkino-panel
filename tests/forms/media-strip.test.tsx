/**
 * The editable asset strip: identity, and a keyboard that does not get lost.
 *
 * An earlier issue was one shape of one defect — the filename, which is the only thing
 * saying *which* asset the control beside it acts on, was the field the row
 * dropped when it ran out of width. The visible half of that is a layout
 * measurement and lives in the browser gates; the half a DOM test can hold is
 * the one that was wrong in the same way and for the same reason: three rows
 * of "Remove", "Move earlier" and "Move later" name no asset at all, so a
 * screen reader lost the identity at *every* width, not only the narrow ones.
 *
 * The rest is what reordering by button costs and what has to be given back.
 * Both moves and removals change what the strip contains, and the browser
 * blurs a control the instant it is disabled or unmounted — so the assertions
 * are on where focus actually landed and on what was announced, because those
 * are the two things an operator with no mouse has instead of the strip.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderPanel } from "../support/render.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { MediaField } from "../../src/components/fields/MediaField.tsx";
import { FieldServicesProvider } from "../../src/components/fields/services.tsx";
import type { FieldMetadata } from "../../src/lib/forms/types.ts";
import type { MediaAsset } from "../../src/lib/media/policy.ts";

const galleryField: FieldMetadata = {
  key: "gallery",
  type: "GALLERY",
  label: "Gallery",
  required: false,
  readOnly: false,
  config: { maxFiles: 4 },
};

const ASSETS: MediaAsset[] = [
  {
    id: "asset_1",
    kind: "IMAGE",
    mimeType: "image/png",
    sizeBytes: 148_320,
    originalName: "cover.png",
    url: "/images/grid-image/image-01.png",
  },
  {
    id: "asset_2",
    kind: "RAW",
    mimeType: "application/pdf",
    sizeBytes: 2_310_400,
    originalName: "specification.pdf",
    url: "/media/asset_2",
  },
  {
    id: "asset_3",
    kind: "IMAGE",
    mimeType: "image/jpeg",
    sizeBytes: 90_100,
    originalName: "diagram.jpg",
    url: "/media/asset_3",
  },
];

/**
 * The strip is controlled, so a test that never re-renders it tests one click
 * and then nothing. This holds the value the way a form does.
 */
function Strip({
  initial = ASSETS,
  onCommit,
}: {
  initial?: MediaAsset[];
  onCommit?: (next: MediaAsset[]) => void;
}) {
  const [value, setValue] = React.useState<MediaAsset[]>(initial);
  return (
    <FieldServicesProvider services={{ upload: async () => ASSETS[0] }}>
      <FormField label="Gallery">
        <MediaField
          field={galleryField}
          value={value}
          path="gallery"
          collection
          onChange={(next) => {
            const list = (next ?? []) as MediaAsset[];
            setValue(list);
            onCommit?.(list);
          }}
          onBlur={() => {}}
        />
      </FormField>
    </FieldServicesProvider>
  );
}

// The name is the one run that takes its own direction — read by that rather
// than by the elements around it, which are layout and change.
const names = () =>
  screen.getAllByRole("listitem").map((row) => row.querySelector('[dir="auto"]')?.textContent);

/** The live region the strip reports moves and removals through. */
const announcement = () => document.querySelector("[aria-live='polite']")?.textContent ?? "";

test("every row control names the asset it acts on", () => {
  renderPanel(<Strip />);

  // The defect this replaces: three identical "Remove"s, one per row, so the
  // control that deletes an asset was indistinguishable from the two that
  // delete the others.
  for (const name of ["cover.png", "specification.pdf", "diagram.jpg"]) {
    assert.ok(screen.getByRole("button", { name: `Remove ${name}` }), `remove names ${name}`);
    assert.ok(
      screen.getByRole("button", { name: `Move ${name} earlier` }),
      `move-earlier names ${name}`,
    );
    assert.ok(
      screen.getByRole("button", { name: `Move ${name} later` }),
      `move-later names ${name}`,
    );
  }
});

test("a move reorders the strip and says where the asset landed", async () => {
  const user = userEvent.setup();
  const commits: MediaAsset[][] = [];
  renderPanel(<Strip onCommit={(next) => commits.push(next)} />);

  await user.click(screen.getByRole("button", { name: "Move cover.png later" }));

  assert.deepEqual(names(), ["specification.pdf", "cover.png", "diagram.jpg"]);
  assert.deepEqual(
    commits.at(-1)?.map((asset) => asset.originalName),
    ["specification.pdf", "cover.png", "diagram.jpg"],
  );
  // The landing position, not the key that was pressed: "moved down" is not
  // something a keyboard user can verify, and after two of them they have lost
  // track of where they are.
  assert.equal(announcement(), "cover.png moved to position 2 of 3.");
});

test("a move keeps focus on the control that made it", async () => {
  const user = userEvent.setup();
  renderPanel(<Strip />);

  // Deliberately a move that lands mid-list, where the pressed arrow stays
  // enabled: this is the case a rescue keyed only on the boundary would miss.
  await user.click(screen.getByRole("button", { name: "Move cover.png later" }));

  assert.equal(names()[1], "cover.png");
  // React reorders the rows by moving DOM nodes, and moving the node holding
  // focus blurs it — so without the rescue the next Tab starts the page again,
  // even though nothing was disabled.
  assert.equal(
    document.activeElement,
    screen.getByRole("button", { name: "Move cover.png later" }),
  );
});

test("a move to the end hands focus to the arrow that still works", async () => {
  const user = userEvent.setup();
  renderPanel(<Strip />);

  // Two presses: the second lands the asset last, which disables the very
  // button being pressed.
  await user.click(screen.getByRole("button", { name: "Move cover.png later" }));
  await user.click(screen.getByRole("button", { name: "Move cover.png later" }));

  assert.deepEqual(names(), ["specification.pdf", "diagram.jpg", "cover.png"]);
  const later = screen.getByRole("button", { name: "Move cover.png later" });
  assert.equal(later.hasAttribute("disabled"), true, "the row is last, so later is spent");
  assert.equal(
    document.activeElement,
    screen.getByRole("button", { name: "Move cover.png earlier" }),
    "focus fell back to the arrow that can still move it",
  );
});

test("a removal announces itself and moves focus to the next row", async () => {
  const user = userEvent.setup();
  renderPanel(<Strip />);

  await user.click(screen.getByRole("button", { name: "Remove specification.pdf" }));

  assert.deepEqual(names(), ["cover.png", "diagram.jpg"]);
  assert.equal(announcement(), "specification.pdf removed.");
  assert.equal(
    document.activeElement,
    screen.getByRole("button", { name: "Remove diagram.jpg" }),
    "the row that took its place",
  );
});

test("removing the last asset leaves focus in the field, on the picker", async () => {
  const user = userEvent.setup();
  renderPanel(<Strip initial={[ASSETS[0]]} />);

  await user.click(screen.getByRole("button", { name: "Remove cover.png" }));

  assert.deepEqual(screen.queryAllByRole("listitem"), []);
  assert.equal(
    document.activeElement,
    screen.getByRole("button", { name: "Add files" }),
    "the strip is gone, so the picker is what is left to focus",
  );
});

/**
 * A single asset is not a sequence, so it has nothing to reorder — and the
 * arrows are absent rather than disabled, on `schema-forms`' rule that a
 * control which exists only to mutate something that cannot be mutated is an
 * offer the form will not honour.
 */
test("one asset gets a remove and no arrows", () => {
  renderPanel(<Strip initial={[ASSETS[0]]} />);

  assert.ok(screen.getByRole("button", { name: "Remove cover.png" }));
  assert.deepEqual(screen.queryAllByRole("button", { name: /Move cover\.png/ }), []);
});
