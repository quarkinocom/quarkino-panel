import assert from "node:assert/strict";
import test from "node:test";

/**
 * The decision `modalHeaderInset` makes, in every combination that changes it.
 *
 * jsdom lays nothing out, so no test anywhere can be asked whether a title
 * ended up under the close button. What it can be asked is what the answer
 * should have been — which is the whole reason this is a function and not
 * three ternaries inside a className.
 */
import { modalHeaderInset } from "../../src/components/ui/modal-header-inset.ts";

test("no close button means nothing to reserve for", () => {
  assert.equal(
    modalHeaderInset({ hasCloseButton: false, hasMedia: false, align: "start" }),
    undefined,
  );
  assert.equal(
    modalHeaderInset({ hasCloseButton: false, hasMedia: false, align: "center" }),
    undefined,
  );
});

test("a media band above takes the button, so the header below is already clear", () => {
  // The one source with a hero band floats its close button over the band.
  // A header that still reserved would be a header with a hole in it.
  assert.equal(
    modalHeaderInset({ hasCloseButton: true, hasMedia: true, align: "start" }),
    undefined,
  );
  assert.equal(
    modalHeaderInset({ hasCloseButton: true, hasMedia: true, align: "center" }),
    undefined,
  );
});

test("a start-aligned header reserves the inline-end only", () => {
  const inset = modalHeaderInset({ hasCloseButton: true, hasMedia: false, align: "start" });
  assert.equal(inset, "pe-18 md:pe-18");
});

test("a centred header reserves both sides, or it is not centred any more", () => {
  // This is the defect the hand-written `pe-14` in three files would have
  // become the moment somebody centred a title: padding one side moves the
  // text off the centre by half the button's width.
  const inset = modalHeaderInset({ hasCloseButton: true, hasMedia: false, align: "center" });
  assert.equal(inset, "px-18 md:px-18");
});

test("every reservation is on a logical side", () => {
  const all = (["start", "center"] as const).map((align) =>
    modalHeaderInset({ hasCloseButton: true, hasMedia: false, align }),
  );

  for (const inset of all) {
    assert.ok(inset);
    // `pl-`/`pr-` would not mirror, and the close button is on the inline-end
    // — which is the left in a Persian panel. No scanner reads a string
    // returned from a function, so this is where that is held.
    assert.doesNotMatch(inset, /\b(pl|pr)-/);
    assert.match(inset, /\b(pe|ps|px)-/);
  }
});
