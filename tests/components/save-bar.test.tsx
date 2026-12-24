import assert from "node:assert/strict";
import test from "node:test";

import * as React from "react";
import { fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { SaveBar } from "../../src/components/ui/save-bar.tsx";

const names = (root: HTMLElement) =>
  [...root.querySelectorAll("button")].map((node) => node.textContent);

test("Cancel comes before the one main action, which submits the form", () => {
  let submitted = 0;
  const view = renderPanel(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submitted += 1;
      }}
    >
      <SaveBar submitLabel="Create" onCancel={() => {}} dirty />
    </form>,
  );
  assert.deepEqual(names(view.container), ["Cancel", "Create"]);
  assert.match(view.container.querySelector('[role="status"]')!.textContent!, /unsaved/i);
  fireEvent.submit(view.container.querySelector("form")!);
  assert.equal(submitted, 1);
  assert.equal(view.container.querySelectorAll("button")[1]!.type, "submit");
});

test("while it saves, neither button can be pressed again", () => {
  const view = renderPanel(<SaveBar submitLabel="Save" onCancel={() => {}} saving dirty />);
  const buttons = [...view.container.querySelectorAll("button")];
  assert.ok(buttons.every((node) => node.disabled));
  assert.equal(buttons[1]!.getAttribute("aria-busy"), "true");
});

test("a conflict says the changes were kept, and offers the newer version", () => {
  let reloaded = false;
  const view = renderPanel(
    <SaveBar submitLabel="Save" conflict={{ onReload: () => (reloaded = true) }} />,
  );
  assert.match(view.container.textContent!, /Someone else saved this first/);
  const see = [...view.container.querySelectorAll("button")].find((node) =>
    node.textContent?.includes("See the new version"),
  )!;
  fireEvent.click(see);
  assert.equal(reloaded, true);
});
