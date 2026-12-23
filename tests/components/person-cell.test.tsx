import assert from "node:assert/strict";
import test from "node:test";

/** A person's column draws their initial before the name, silently, as the board draws an author. */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { Cell } from "../../src/lib/pages/cells.tsx";

test("a person's name comes after their initial, which a screen reader does not say again", () => {
  const view = renderPanel(<Cell kind="person" value="Sara Mohammadi" />);
  assert.equal(view.container.textContent, "SMSara Mohammadi");
  const initials = view.container.querySelector('[aria-hidden="true"]')!;
  assert.equal(initials.textContent, "SM");
});

test("a person with a second line keeps it, after the initial", () => {
  const view = renderPanel(
    <Cell kind="person" value={{ title: "Ada Lovelace", subtitle: "ada@example.test" }} />,
  );
  assert.match(view.container.textContent ?? "", /^ALAda Lovelaceada@example\.test$/);
});

test("nobody is not drawn as a person: no initial, only that it is not set", () => {
  const view = renderPanel(<Cell kind="person" value={undefined} />);
  assert.equal(view.container.querySelector(".rounded-full"), null);
});
