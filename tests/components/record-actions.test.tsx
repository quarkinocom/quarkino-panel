import assert from "node:assert/strict";
import test from "node:test";

/**
 * What `RecordActions` promises that a `DropdownMenu` in a cell would not.
 *
 * The type-level half — a `tone: "danger"` action without a `confirm` is a
 * compile error — is proved by `tsc` rather than here, and deliberately: a
 * runtime test for it would have to construct the value the compiler refuses.
 * What is left is the behaviour: a destructive action does not act on the
 * press, the confirmation reaches the action with the reason it collected, an
 * empty set draws no control at all, and a failure is reported.
 */
import * as React from "react";
import { act, fireEvent, waitFor } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { RecordActions, type RecordAction } from "../../src/components/ui/record-actions.tsx";

const trigger = (container: HTMLElement) => container.querySelector("button")!;

/**
 * Radix opens a menu on `pointerdown`, and jsdom has no pointer events at all
 * — `fireEvent.click` reaches the trigger and opens nothing. The keyboard path
 * is the one that works here, and it is the better assertion anyway: it is the
 * path `operator-experience` asks to be first-class, and a menu that only
 * opened under a mouse would pass a click-driven test and fail a keyboard user.
 */
function openMenu(view: { container: HTMLElement; layerRoot: HTMLElement }) {
  fireEvent.keyDown(trigger(view.container), { key: "Enter" });
  return waitFor(() => {
    const items = [...view.layerRoot.querySelectorAll('[role="menuitem"]')];
    assert.ok(items.length > 0, "the trigger opened nothing");
    return items;
  });
}

const confirmable = (onSelect: RecordAction["onSelect"]): RecordAction => ({
  id: "delete",
  label: "Delete",
  tone: "danger",
  onSelect,
  confirm: {
    title: "Delete this record?",
    description: "Deletes 1 record.",
    confirmLabel: "Delete",
    cancelLabel: "Cancel",
  },
});

test("no actions means no control, not a control that opens nothing", () => {
  /*
   * `DataTableExpansion.expandable`'s rule one column over: a trigger that
   * opens an empty surface is a promise the row could not keep, and an
   * operator who presses two of them learns to distrust the rest.
   */
  const view = renderPanel(<RecordActions record="Ada" actions={[]} />);
  assert.equal(view.container.querySelector("button"), null);
});

test("the trigger is named for the record", () => {
  const view = renderPanel(
    <RecordActions
      record="Ada Lovelace"
      actions={[{ id: "a", label: "Edit", onSelect: () => {} }]}
    />,
  );
  assert.match(trigger(view.container).getAttribute("aria-label") ?? "", /Ada Lovelace/);
});

test("a destructive action does not run on the press that chose it", async () => {
  /*
   * The acceptance criterion, as a test: a delete that acts on click is not
   * something this base offers, and the confirmation is `ConfirmDialog` rather
   * than a second dialog written per caller.
   */
  let ran = 0;
  const view = renderPanel(
    <RecordActions record="Ada" actions={[confirmable(() => void (ran += 1))]} />,
  );

  const items = await openMenu(view);
  const item = items.find((node) => node.textContent?.includes("Delete"))!;
  fireEvent.click(item);

  await waitFor(() => {
    assert.ok(view.layerRoot.querySelector('[role="alertdialog"]'));
  });
  // The whole point: the menu closed, the dialog opened, and nothing happened
  // to the record.
  assert.equal(ran, 0);
});

test("the reason a confirmation collects reaches the action", async () => {
  /*
   * `ux` calls the attributable reason a first-class part of the form. A
   * dialog that collects one the action never receives is worse than one that
   * never asked, because the operator believes they recorded something.
   */
  const seen: (string | undefined)[] = [];
  const action: RecordAction = {
    ...confirmable((reason) => void seen.push(reason)),
    confirm: {
      title: "Delete this record?",
      description: "Deletes 1 record.",
      confirmLabel: "Delete",
      cancelLabel: "Cancel",
      reason: { label: "Why?", required: true },
    },
  };

  const view = renderPanel(<RecordActions record="Ada" actions={[action]} />);
  const [item] = await openMenu(view);
  fireEvent.click(item);

  const textarea = await waitFor(() => {
    const found = view.layerRoot.querySelector("textarea");
    assert.ok(found);
    return found;
  });
  fireEvent.change(textarea, { target: { value: "Duplicate of #12" } });

  const confirm = [...view.layerRoot.querySelectorAll("button")].find(
    (node) => node.textContent === "Delete",
  )!;
  fireEvent.click(confirm);

  await waitFor(() => assert.deepEqual(seen, ["Duplicate of #12"]));
});

test("an action that fails is reported, naming the action and the record", async () => {
  /*
   * The same failure policy `RecordSwitch` has, in the same file's words: a
   * write this component started, that failed, is reported by this component.
   * Two policies in one row layer is a row nobody can predict.
   */
  const view = renderPanel(
    <RecordActions
      record="Ada"
      actions={[
        {
          id: "duplicate",
          label: "Duplicate",
          onSelect: () =>
            Promise.reject({ code: "SERVER", message: "Upstream said no.", status: 500 }),
        },
      ]}
    />,
  );

  const [item] = await openMenu(view);
  fireEvent.click(item);

  await waitFor(() => {
    const text = view.layerRoot.textContent ?? "";
    assert.match(text, /Duplicate/);
    assert.match(text, /Ada/);
    assert.match(text, /Upstream said no\./);
  });
});

test("closing the confirmation hands focus back to the trigger", async () => {
  /*
   * The one thing in this component that no gate and no click could have
   * found, and it was found by walking it with a keyboard.
   *
   * A menu closes on select, so by the time the dialog closes the item that
   * opened it has unmounted — and Radix restores focus to the element that was
   * focused when the dialog opened. That element is gone, focus lands on
   * `<body>`, and an operator who confirmed one row's delete is returned to the
   * top of the page. `ConfirmDialog` grew `onCloseAutoFocus` for it and this
   * component passes its own trigger.
   */
  const view = renderPanel(<RecordActions record="Ada" actions={[confirmable(() => {})]} />);
  const button = trigger(view.container);

  const [item] = await openMenu(view);
  fireEvent.click(item);
  await waitFor(() => assert.ok(view.layerRoot.querySelector('[role="alertdialog"]')));

  const cancel = [...view.layerRoot.querySelectorAll("button")].find(
    (node) => node.textContent === "Cancel",
  )!;
  fireEvent.click(cancel);

  /*
   * `act` and a real wait, not `waitFor`. The dialog has an exit animation, and
   * this repo has already measured what a `waitFor` wrapped around a Radix
   * dismiss timer does to `node --test`: 60 seconds and a heap limit, not a
   * failure. `copy-button.test.tsx` documents the idiom.
   */
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 300));
  });

  assert.equal(view.layerRoot.querySelector('[role="alertdialog"]'), null);
  assert.equal(document.activeElement, button);
});

test("a confirmed action that fails is reported inside the confirmation, which stays open", async () => {
  /*
   * The confirmation is where the operator is looking, so the refusal is
   * written there rather than in a toast behind a dialog that already closed.
   */
  const view = renderPanel(
    <RecordActions
      record="Ada"
      actions={[
        confirmable(() =>
          Promise.reject({ code: "CONFLICT", message: "Still referenced.", status: 409 }),
        ),
      ]}
    />,
  );
  const [item] = await openMenu(view);
  fireEvent.click(item);
  await waitFor(() => assert.ok(view.layerRoot.querySelector('[role="alertdialog"]')));

  const confirm = [...view.layerRoot.querySelectorAll("button")].find(
    (node) => node.textContent === "Delete",
  )!;
  fireEvent.click(confirm);
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });

  const dialog = view.layerRoot.querySelector('[role="alertdialog"]');
  assert.ok(dialog, "the confirmation closed on a failure");
  assert.equal(dialog.querySelector('[role="alert"]')?.textContent, "Still referenced.");
});
