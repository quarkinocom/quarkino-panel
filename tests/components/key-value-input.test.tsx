import assert from "node:assert/strict";
import test from "node:test";

/**
 * `KeyValueInput`: two columns of a repeater, the key a Latin identifier.
 */
import * as React from "react";
import { fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { KeyValueInput, type KeyValuePair } from "../../src/components/ui/key-value-input.tsx";

function Harness(props: { initial?: KeyValuePair[]; readOnly?: boolean; headers?: boolean }) {
  const [pairs, setPairs] = React.useState<KeyValuePair[]>(props.initial ?? []);
  return (
    <>
      <FormField label="Headers">
        <KeyValueInput
          value={pairs}
          onChange={setPairs}
          readOnly={props.readOnly}
          headers={props.headers}
          valueHeader="Content"
        />
      </FormField>
      <output>{JSON.stringify(pairs)}</output>
    </>
  );
}

const stored = (container: HTMLElement) =>
  JSON.parse(container.querySelector("output")!.textContent!) as KeyValuePair[];

test("each cell is named by its column and row, with the caller's heading where given", () => {
  const view = renderPanel(<Harness initial={[{ key: "cache", value: "no-store" }]} />);
  assert.equal(
    (view.getByRole("textbox", { name: "Key, row 1" }) as HTMLInputElement).value,
    "cache",
  );
  assert.equal(
    (view.getByRole("textbox", { name: "Content, row 1" }) as HTMLInputElement).value,
    "no-store",
  );
});

test("the key is an identifier: left to right, and the value follows its own text", () => {
  const view = renderPanel(<Harness initial={[{ key: "cache", value: "x" }]} />, { locale: "fa" });
  assert.equal(view.getByRole("textbox", { name: /^Key|^کلید/ }).getAttribute("dir"), "ltr");
  assert.equal(view.getByRole("textbox", { name: /Content/ }).getAttribute("dir"), "auto");
});

test("typing writes the pair, and an added row is empty", () => {
  const view = renderPanel(<Harness />);
  fireEvent.click(view.getByRole("button", { name: "Add a row" }));
  fireEvent.change(view.getByRole("textbox", { name: "Key, row 1" }), { target: { value: "a" } });
  fireEvent.change(view.getByRole("textbox", { name: "Content, row 1" }), {
    target: { value: "b" },
  });
  assert.deepEqual(stored(view.container), [{ key: "a", value: "b" }]);
});

test("hidden headings are still there for a screen reader", () => {
  const view = renderPanel(<Harness initial={[{ key: "a", value: "b" }]} headers={false} />);
  const head = view.container.querySelector("thead")!;
  assert.ok(head.className.includes("sr-only"));
  assert.ok(view.getByRole("columnheader", { name: "Key", hidden: true }));
});

test("read-only shows the pairs and nothing to change them with", () => {
  const view = renderPanel(<Harness initial={[{ key: "a", value: "b" }]} readOnly />);
  assert.equal(
    (view.getByRole("textbox", { name: "Key, row 1" }) as HTMLInputElement).readOnly,
    true,
  );
  assert.equal(view.queryByRole("button"), null);
});
