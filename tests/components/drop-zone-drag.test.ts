import assert from "node:assert/strict";
import test from "node:test";

/**
 * The half of `DropZone` that can be wrong rather than merely plain.
 *
 * jsdom does not only lay nothing out here — it dispatches no drag at all, and
 * a `DataTransfer` cannot be constructed in it. So this is not the usual "the
 * component test could not see the geometry": it is the only shape any of
 * these three decisions can be tested in.
 *
 * All three have already been defects in something. The source block this was
 * ported from lit its zone up for a drag of selected text; a counter without a
 * clamp is the reason drop zones on the web go dead after the first drag that
 * begins inside them; and a folder that reaches a policy check gets told it is
 * the wrong *file type*, which is true about something the operator never
 * chose.
 */
import {
  carriesFiles,
  isDragActive,
  nextDragDepth,
  readDroppedEntries,
  type DroppedEntry,
} from "../../src/components/ui/drop-zone-drag.ts";

/** Stands in for a `File`; nothing here reads anything off one. */
const file = (name: string) => ({ name }) as unknown as File;

test("a drag carrying files says so", () => {
  assert.equal(carriesFiles(["Files"]), true);
  assert.equal(carriesFiles(["text/plain", "Files"]), true);
});

test("a drag of selected text is not a file drag", () => {
  // The source block's zone lit up for this and then accepted nothing, which
  // is the worst of the three possible behaviours: it promised.
  assert.equal(carriesFiles(["text/plain", "text/html"]), false);
  assert.equal(carriesFiles([]), false);
});

test("a missing types list is not a file drag", () => {
  assert.equal(carriesFiles(undefined), false);
  assert.equal(carriesFiles(null), false);
});

test("types is read as an ArrayLike, because in some engines it is not an array", () => {
  // `DataTransfer.types` is a live `DOMStringList` in older engines, and
  // `.includes` is not on one. Reading it with a loop is the whole reason this
  // is not a one-line `Array.prototype.includes` call at the call site.
  const live = { length: 2, 0: "text/plain", 1: "Files" };
  assert.equal(carriesFiles(live), true);
});

test("one enter and one leave return the zone to idle", () => {
  assert.equal(nextDragDepth(0, "enter"), 1);
  assert.equal(nextDragDepth(1, "leave"), 0);
});

test("the count survives a zone made of several elements", () => {
  // `dragenter` and `dragleave` fire once per element the pointer crosses, so
  // an icon, a label and a button report three leaves for one exit. Without the
  // count the zone flickers off the moment the pointer reaches its own icon.
  let depth = 0;
  for (const signal of ["enter", "enter", "enter"] as const) depth = nextDragDepth(depth, signal);
  assert.equal(isDragActive(depth, false), true);
  depth = nextDragDepth(depth, "leave");
  depth = nextDragDepth(depth, "leave");
  assert.equal(isDragActive(depth, false), true, "still inside — two of three children left");
  depth = nextDragDepth(depth, "leave");
  assert.equal(isDragActive(depth, false), false);
});

test("a leave with no enter of its own cannot take the count below zero", () => {
  // This is the defect the clamp exists for, and it does not look like an
  // off-by-one: a count at −1 needs *two* enters before the zone ever lights up
  // again, so the drop zone works, then works every other time.
  const stray = nextDragDepth(0, "leave");
  assert.equal(stray, 0);
  assert.equal(isDragActive(nextDragDepth(stray, "enter"), false), true);
});

test("a drop clears the count however deep it got", () => {
  assert.equal(nextDragDepth(4, "end"), 0);
});

test("a disabled zone never lights up, even mid-drag", () => {
  // `disabled` can become true *while* a file is over the zone — the field
  // reaches maxFiles — and a zone that stays lit is an offer that will not be
  // honoured.
  assert.equal(isDragActive(3, true), false);
  assert.equal(isDragActive(3, false), true);
});

test("a drop of files hands over the files", () => {
  const entries: DroppedEntry[] = [{ file: file("a.png") }, { file: file("b.png") }];
  const { files, directories } = readDroppedEntries(entries);
  assert.deepEqual(
    files.map((each) => each.name),
    ["a.png", "b.png"],
  );
  assert.equal(directories, 0);
});

test("a folder is counted, not passed on as a file", () => {
  const entries: DroppedEntry[] = [
    { file: file("holiday"), directory: true },
    { file: file("a.png") },
  ];
  const { files, directories } = readDroppedEntries(entries);
  assert.deepEqual(
    files.map((each) => each.name),
    ["a.png"],
  );
  assert.equal(directories, 1);
});

test("an item that is not a file at all is dropped silently", () => {
  // Dragging a URL out of the address bar produces an item with a `kind` of
  // "string", and `getAsFile()` on one returns null.
  const { files, directories } = readDroppedEntries([{ file: null }]);
  assert.deepEqual(files, []);
  assert.equal(directories, 0);
});

test("an entry the platform could not be asked about is treated as a file", () => {
  // `webkitGetAsEntry` is absent, or the drop arrived as a bare `FileList`.
  // Refusing everything in that case would break the drop on the engines that
  // cannot answer, which is the wrong way round: the policy check downstream is
  // what a mystery entry is for.
  const { files, directories } = readDroppedEntries([
    { file: file("a.png"), directory: undefined },
  ]);
  assert.equal(files.length, 1);
  assert.equal(directories, 0);
});
