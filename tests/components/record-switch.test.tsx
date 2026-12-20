import assert from "node:assert/strict";
import test from "node:test";

/**
 * The four questions an earlier issue asks of a row switch, as four assertions.
 *
 * jsdom lays nothing out, so the coarse-pointer arithmetic is not here — that
 * is `hit-slop.test.ts`, which has no DOM at all, and the browser gate. What is
 * here is the part a review would miss and a screenshot cannot show: the knob
 * moves before the server answers, it goes back when the server refuses, the
 * refusal is *reported* rather than swallowed, and a control the operator may
 * not use still keeps its tab stop.
 */
import * as React from "react";
import { fireEvent, waitFor } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { RecordSwitch } from "../../src/components/ui/record-switch.tsx";

const control = (container: HTMLElement) => container.querySelector('[role="switch"]')!;

/** A promise the test resolves or rejects when it chooses to. */
function deferred() {
  let settle!: (value?: unknown) => void;
  let fail!: (reason?: unknown) => void;
  const promise = new Promise<void>((resolve, reject) => {
    settle = resolve as () => void;
    fail = reject;
  });
  return { promise, settle, fail };
}

test("the knob moves before the server has answered, and says it is busy", async () => {
  /*
   * The decision this pins: a switch is the operator's own input echoed back,
   * not a value being re-read, so `InlineRefresh`'s stale-value-stays rule does
   * not apply to the knob. A switch that waits for a round trip before moving
   * is a switch that reads as broken.
   */
  const write = deferred();
  const view = renderPanel(
    <RecordSwitch checked={false} label="Published" record="Ada" onChange={() => write.promise} />,
  );

  fireEvent.click(control(view.container));

  await waitFor(() => {
    assert.equal(control(view.container).getAttribute("aria-checked"), "true");
    assert.equal(control(view.container).getAttribute("aria-busy"), "true");
  });

  write.settle();
});

test("a second flip while one is in flight is refused", async () => {
  /*
   * Two writes racing to one boolean is a settlement this base cannot make for
   * the caller, so the second press does nothing at all — and it is refused by
   * the handler rather than by `disabled`, which would cost the tab stop in the
   * middle of an interaction.
   */
  const write = deferred();
  let calls = 0;
  const view = renderPanel(
    <RecordSwitch
      checked={false}
      label="Published"
      record="Ada"
      onChange={() => {
        calls += 1;
        return write.promise;
      }}
    />,
  );

  fireEvent.click(control(view.container));
  await waitFor(() => assert.equal(control(view.container).getAttribute("aria-busy"), "true"));
  fireEvent.click(control(view.container));

  assert.equal(calls, 1);
  assert.ok(!control(view.container).hasAttribute("disabled"));

  write.settle();
});

test("a refused write puts the knob back and names the record in a toast", async () => {
  /*
   * The one the issue calls out by name: *a silently reverted toggle is worse
   * than no toggle*. Reverting and reporting are one act, which is why the
   * component does both rather than handing the caller an `onError` somebody
   * can pass a no-op to.
   */
  const write = deferred();
  const view = renderPanel(
    <RecordSwitch checked={false} label="Published" record="Ada" onChange={() => write.promise} />,
  );

  fireEvent.click(control(view.container));
  await waitFor(() => assert.equal(control(view.container).getAttribute("aria-checked"), "true"));

  write.fail({ code: "CONFLICT", message: "Someone else changed it.", status: 409 });

  await waitFor(() => {
    assert.equal(control(view.container).getAttribute("aria-checked"), "false");
    assert.equal(control(view.container).getAttribute("aria-busy"), null);
  });

  await waitFor(() => {
    const text = view.layerRoot.textContent ?? "";
    // The record, because a toast that says "could not save" leaves the
    // operator hunting for which of twenty rows it was about.
    assert.match(text, /Ada/);
    assert.match(text, /Someone else changed it\./);
  });
});

test("a read-only switch keeps its tab stop, announces itself, and refuses the change", async () => {
  /*
   * `schema-forms`' second shape and deliberately not its fourth. A switch is
   * also the *display* of the boolean, so somebody who may not flip it still
   * has to be able to read it — and `disabled` would take it out of the tab
   * order to say so.
   */
  let calls = 0;
  const view = renderPanel(
    <RecordSwitch
      checked
      readOnly
      label="Published"
      record="Ada"
      onChange={() => {
        calls += 1;
      }}
    />,
  );

  const element = control(view.container);
  assert.equal(element.getAttribute("aria-readonly"), "true");
  assert.ok(!element.hasAttribute("disabled"));

  fireEvent.click(element);
  assert.equal(calls, 0);
  assert.equal(control(view.container).getAttribute("aria-checked"), "true");
});

test("the accessible name carries the record, not only the field", () => {
  /*
   * Twenty switches called "Published" are one control repeated twenty times
   * to anyone reaching them through a list of form controls, where the column
   * header that tells the rows apart is not read.
   */
  const view = renderPanel(
    <RecordSwitch checked={false} label="Published" record="Ada Lovelace" onChange={() => {}} />,
  );

  const name = control(view.container).getAttribute("aria-label") ?? "";
  assert.match(name, /Published/);
  assert.match(name, /Ada Lovelace/);
});
