import assert from "node:assert/strict";
import test from "node:test";

/**
 * `ConfirmDialog` waiting on its action.
 *
 * The dialog used to close on the press, whatever the action then did, so a
 * refusal from the server arrived — if it arrived anywhere — in a toast behind
 * a dialog that was already gone. What is held here is the wait itself: busy
 * while it runs, nothing that closes it in the meantime, closed on success, and
 * open with the reason on failure.
 */
import * as React from "react";
import { act, fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { ConfirmDialog } from "../../src/components/ui/alert-dialog.tsx";

/**
 * A real wait inside `act`, never `waitFor`: a `waitFor` around a Radix
 * dismiss timer has cost this repo a heap limit rather than a failure
 * (`copy-button.test.tsx`).
 */
const settle = (ms = 50) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });

function Harness({
  onConfirm,
  closes,
}: {
  onConfirm: () => void | Promise<unknown>;
  closes: boolean[];
}) {
  const [open, setOpen] = React.useState(true);
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        closes.push(next);
        setOpen(next);
      }}
      tone="danger"
      title="Delete this record?"
      description="Deletes 1 record."
      confirmLabel="Delete"
      cancelLabel="Cancel"
      onConfirm={onConfirm}
    />
  );
}

const button = (root: HTMLElement, name: string) =>
  [...root.querySelectorAll("button")].find((node) => node.textContent?.includes(name))!;
const dialogOf = (root: HTMLElement) => root.querySelector('[role="alertdialog"]');

function deferred() {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

test("focus opens on Cancel, so a stray Enter gives the safe answer", async () => {
  const view = renderPanel(<Harness onConfirm={() => {}} closes={[]} />);
  await settle();
  assert.equal(document.activeElement, button(view.layerRoot, "Cancel"));
});

test("a plain action closes the dialog on the press, as it always did", async () => {
  const closes: boolean[] = [];
  const view = renderPanel(<Harness onConfirm={() => {}} closes={closes} />);
  await settle();
  fireEvent.click(button(view.layerRoot, "Delete"));
  assert.deepEqual(closes, [false]);
});

test("a promised action holds the dialog open, busy, until it resolves", async () => {
  const closes: boolean[] = [];
  const wait = deferred();
  const view = renderPanel(<Harness onConfirm={() => wait.promise} closes={closes} />);
  await settle();

  fireEvent.click(button(view.layerRoot, "Delete"));
  await settle();

  const action = button(view.layerRoot, "Delete");
  assert.equal(action.getAttribute("aria-busy"), "true");
  assert.equal(action.disabled, true);
  assert.match(view.layerRoot.querySelector('[role="status"]')?.textContent ?? "", /Working/);
  // Focus is held by the dialog rather than dropped to the page behind it.
  assert.ok(dialogOf(view.layerRoot)?.contains(document.activeElement));

  // Neither way out works while the action runs.
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  fireEvent.click(button(view.layerRoot, "Cancel"));
  await settle();
  assert.ok(dialogOf(view.layerRoot), "the dialog closed while its action was running");
  assert.deepEqual(closes, []);

  await act(async () => wait.resolve());
  assert.deepEqual(closes, [false]);
});

test("a refusal stays in the dialog, with the server's own words", async () => {
  const closes: boolean[] = [];
  const view = renderPanel(
    <Harness
      onConfirm={() =>
        Promise.reject({ code: "CONFLICT", message: "Still referenced.", status: 409 })
      }
      closes={closes}
    />,
  );
  await settle();
  fireEvent.click(button(view.layerRoot, "Delete"));
  await settle();

  assert.ok(dialogOf(view.layerRoot));
  assert.deepEqual(closes, []);
  assert.equal(view.layerRoot.querySelector('[role="alert"]')?.textContent, "Still referenced.");
  // Trying again is one press away.
  const action = button(view.layerRoot, "Delete");
  assert.equal(action.disabled, false);
  assert.equal(action.hasAttribute("aria-busy"), false);
});

test("a refusal with nothing to say gets the dialog's own sentence", async () => {
  const view = renderPanel(
    <Harness onConfirm={() => Promise.reject(new Error(""))} closes={[]} />,
    { locale: "fa" },
  );
  await settle();
  fireEvent.click(button(view.layerRoot, "Delete"));
  await settle();
  assert.equal(
    view.layerRoot.querySelector('[role="alert"]')?.textContent,
    "انجام نشد. دوباره تلاش کنید یا انصراف دهید.",
  );
});

function Guarded(props: Partial<React.ComponentProps<typeof ConfirmDialog>>) {
  return (
    <ConfirmDialog
      open
      onOpenChange={() => {}}
      title="Delete 47 records?"
      description="Nothing brings them back."
      confirmLabel="Delete"
      cancelLabel="Cancel"
      onConfirm={() => {}}
      {...props}
    />
  );
}

test("a typed word holds the action until it matches, in either digits", async () => {
  const view = renderPanel(<Guarded typed="47" />, { locale: "fa" });
  await settle();
  const input = view.layerRoot.querySelector("input")!;
  assert.equal(input.placeholder, "۴۷");
  assert.equal(button(view.layerRoot, "Delete").disabled, true);
  fireEvent.change(input, { target: { value: "46" } });
  assert.equal(button(view.layerRoot, "Delete").disabled, true);
  for (const value of ["47", " ۴۷ "]) {
    fireEvent.change(input, { target: { value } });
    assert.equal(button(view.layerRoot, "Delete").disabled, false, value);
  }
});

test("a code keeps its Latin digits where a Persian panel shows it", async () => {
  const view = renderPanel(<Guarded typed="QK-10" />, { locale: "fa" });
  await settle();
  assert.equal(view.layerRoot.querySelector("input")!.placeholder, "QK-10");
});

test("a dry run is shown before the action is allowed, and can be asked again", async () => {
  let asked = 0;
  const run = () => {
    asked += 1;
    return asked === 1 ? Promise.reject(new Error("down")) : Promise.resolve(["3 prices change"]);
  };
  const view = renderPanel(<Guarded dryRun={{ title: "What changes", run }} />);
  await settle();
  assert.equal(button(view.layerRoot, "Delete").disabled, true);
  fireEvent.click(button(view.layerRoot, "Check again"));
  await settle();
  assert.match(view.layerRoot.textContent!, /3 prices change/);
  assert.equal(button(view.layerRoot, "Delete").disabled, false);
});
