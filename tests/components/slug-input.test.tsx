import assert from "node:assert/strict";
import test from "node:test";

/**
 * `SlugInput`: a fixed prefix that is part of the description, in a group that
 * reads left to right in both languages.
 */
import * as React from "react";
import { fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { SlugInput } from "../../src/components/ui/slug-input.tsx";

function Harness(props: { initial?: string; readOnly?: boolean; disabled?: boolean }) {
  const [value, setValue] = React.useState(props.initial ?? "");
  return (
    <>
      <FormField label="Address" description="Shown in the link.">
        <SlugInput
          prefix="/blog/"
          value={value}
          onChange={setValue}
          readOnly={props.readOnly}
          disabled={props.disabled}
        />
      </FormField>
      <output>{value}</output>
    </>
  );
}

const stored = (container: HTMLElement) => container.querySelector("output")!.textContent;

test("the prefix is read with the field, ahead of its own hint", () => {
  const view = renderPanel(<Harness />, { locale: "fa" });
  const box = view.getByRole("textbox", { name: "Address" });
  const described = (box.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent);
  assert.deepEqual(described, ["/blog/", "Shown in the link."]);
});

test("the group is left to right even in a Persian form", () => {
  const view = renderPanel(<Harness />, { locale: "fa" });
  const box = view.getByRole("textbox", { name: "Address" });
  assert.equal(box.closest("[dir]")?.getAttribute("dir"), "ltr");
});

test("typing is made into a slug, and a trailing hyphen is trimmed on blur", () => {
  const view = renderPanel(<Harness />);
  const box = view.getByRole("textbox", { name: "Address" });
  fireEvent.change(box, { target: { value: "Spring Sale-" } });
  assert.equal(stored(view.container), "spring-sale-");
  fireEvent.blur(box);
  assert.equal(stored(view.container), "spring-sale");
});

test("read-only keeps the tab stop and disabled drops it", () => {
  const readOnly = renderPanel(<Harness initial="spring" readOnly />);
  const box = readOnly.getByRole("textbox", { name: "Address" }) as HTMLInputElement;
  assert.equal(box.readOnly, true);
  assert.equal(box.disabled, false);
  const disabled = renderPanel(<Harness initial="spring" disabled />);
  assert.equal(
    (disabled.getByRole("textbox", { name: "Address" }) as HTMLInputElement).disabled,
    true,
  );
});
