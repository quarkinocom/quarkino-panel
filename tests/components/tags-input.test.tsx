/**
 * What a tag field does with what it is given. The splitting and the
 * folding are pure and held first; then the keys, the paste, the chips and
 * what is said about each change.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderPanel } from "../support/render.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { TagsInput } from "../../src/components/ui/tags-input.tsx";
import { MultiSelectField } from "../../src/components/fields/MultiSelectField.tsx";
import { addTags, splitTags } from "../../src/components/ui/tags-input-value.ts";

test("a list splits on both scripts' commas and semicolons, newlines and tabs", () => {
  assert.deepEqual(splitTags("a, b،c;d؛e\nf\tg,, "), ["a", "b", "c", "d", "e", "f", "g"]);
});

test("a duplicate folds by digits, letters and case, and keeps the first spelling", () => {
  const result = addTags(["۱۴۰۵", "كتاب"], ["1405", "کتاب", "Report", "report"]);
  assert.deepEqual(result.next, ["۱۴۰۵", "كتاب", "Report"]);
  assert.deepEqual(result.added, ["Report"]);
  assert.deepEqual(result.duplicates, ["1405", "کتاب", "report"]);
});

test("the cap refuses what is past it and keeps what fits", () => {
  const result = addTags(["a"], ["b", "c", "d"], 3);
  assert.deepEqual(result.next, ["a", "b", "c"]);
  assert.deepEqual(result.refused, ["d"]);
});

function Harness({ initial = [], max }: { initial?: string[]; max?: number }) {
  const [value, setValue] = React.useState(initial);
  return (
    <form onSubmit={(event) => event.preventDefault()}>
      <FormField label="Keywords">
        <TagsInput value={value} onValueChange={setValue} max={max} />
      </FormField>
      <output>{value.join("|")}</output>
    </form>
  );
}
const stored = (container: HTMLElement) => container.querySelector("output")?.textContent;
const live = (container: HTMLElement) => container.querySelector("[aria-live]")?.textContent;

test("Enter, a comma and a Persian comma each commit, and Backspace takes the last back", async () => {
  const user = userEvent.setup();
  const { container } = renderPanel(<Harness />);
  const box = screen.getByRole("textbox", { name: "Keywords" });
  await user.type(box, "alpha{Enter}beta,گاما،");
  assert.equal(stored(container), "alpha|beta|گاما");
  assert.equal((box as HTMLInputElement).value, "");
  await user.keyboard("{Backspace}");
  assert.equal(stored(container), "alpha|beta");
  assert.equal(live(container), "گاما removed.");
});

test("a pasted column arrives as tags, and a repeat is said once rather than kept", async () => {
  const { container } = renderPanel(<Harness initial={["alpha"]} />);
  const box = screen.getByRole("textbox", { name: "Keywords" });
  fireEvent.paste(box, { clipboardData: { getData: () => "beta\nALPHA\ngamma" } });
  assert.equal(stored(container), "alpha|beta|gamma");
  fireEvent.paste(box, { clipboardData: { getData: () => "Alpha," } });
  assert.equal(live(container), "Alpha is already in the list.");
});

test("each tag has a named remove button and its own direction", async () => {
  const user = userEvent.setup();
  const { container } = renderPanel(<Harness initial={["گزارش", "release"]} />);
  assert.ok(container.querySelector('span[dir="auto"]'));
  await user.click(screen.getByRole("button", { name: "Remove release" }));
  assert.equal(stored(container), "گزارش");
  assert.equal(document.activeElement, screen.getByRole("textbox", { name: "Keywords" }));
});

test("a cap draws a described count and refuses the next tag out loud", async () => {
  const user = userEvent.setup();
  const { container } = renderPanel(<Harness initial={["a", "b"]} max={2} />);
  const box = screen.getByRole("textbox", { name: "Keywords" });
  const count = [...container.querySelectorAll("span")].find(
    (span) => span.textContent === "2 of 2",
  );
  assert.ok(count, "the count is drawn");
  assert.ok(box.getAttribute("aria-describedby")?.includes(count.id));
  await user.type(box, "c{Enter}");
  assert.equal(stored(container), "a|b");
  assert.equal(live(container), "No more than 2 tags.");
});

test("typing and leaving the field keeps the word", async () => {
  const user = userEvent.setup();
  const { container } = renderPanel(<Harness />);
  await user.type(screen.getByRole("textbox", { name: "Keywords" }), "left");
  await user.tab();
  assert.equal(stored(container), "left");
});

test("SchemaForm reaches it as MULTISELECT with config.freeEntry", () => {
  renderPanel(
    <FormField label="Keywords">
      <MultiSelectField
        field={{
          key: "keywords",
          type: "MULTISELECT",
          label: "Keywords",
          required: false,
          config: { freeEntry: true, maxItems: 7 },
        }}
        path="keywords"
        value={["one"]}
        onChange={() => {}}
        onBlur={() => {}}
      />
    </FormField>,
  );
  assert.ok(screen.getByRole("textbox", { name: "Keywords" }));
  assert.ok(screen.getByText("1 of 7"));
});
