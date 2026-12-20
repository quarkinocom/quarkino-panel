import assert from "node:assert/strict";
import test from "node:test";

/**
 * The half of the hold that is wiring rather than arithmetic — which key
 * starts it, what stops it, and the fact that none of the ordinary ways of
 * pressing a button can get past it.
 *
 * The pointer path is deliberately not here. jsdom has no pointer capture and
 * no notion of a finger sliding off a control, so a passing test would only be
 * asserting that the handlers are attached; `component-port` is explicit that
 * `user.click` is a mouse. That half is verified in a browser.
 */
import * as React from "react";
import { act, fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { HoldToConfirmButton } from "../../src/components/ui/hold-to-confirm-button.tsx";

/** Long enough that no test completes a hold by accident. */
const NEVER = 100_000;

/** jsdom drives `requestAnimationFrame` off a timer; let some frames land. */
const frames = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 60));
  });
};

test("a click does not confirm", async () => {
  // The whole point. A click path that also worked would make the friction
  // optional, and the source's own demo is one click away from deleting.
  let confirmed = 0;
  const view = renderPanel(
    <HoldToConfirmButton holdingLabel="Holding" onConfirm={() => (confirmed += 1)}>
      Delete
    </HoldToConfirmButton>,
  );

  fireEvent.click(view.container.querySelector("button") as HTMLButtonElement);
  await frames();

  assert.equal(confirmed, 0);
  view.unmount();
});

test("it cannot submit the form it is standing in", async () => {
  // A click still fires on release. Left as the default `submit`, that click
  // would post the form and the hold would have guarded nothing.
  const view = renderPanel(
    <HoldToConfirmButton holdingLabel="Holding" onConfirm={() => {}}>
      Delete
    </HoldToConfirmButton>,
  );

  assert.equal(view.container.querySelector("button")?.type, "button");
  view.unmount();
});

test("a held key confirms", async () => {
  let confirmed = 0;
  const view = renderPanel(
    <HoldToConfirmButton holdMs={0} holdingLabel="Holding" onConfirm={() => (confirmed += 1)}>
      Delete
    </HoldToConfirmButton>,
  );

  const button = view.container.querySelector("button") as HTMLButtonElement;
  fireEvent.keyDown(button, { key: " " });
  await frames();

  assert.equal(confirmed, 1);
  view.unmount();
});

test("Enter holds too, and neither key also activates the button", async () => {
  // Space activates on release and Enter on press. If the default were left
  // alone the control would fire twice, once as a hold and once as a click.
  let confirmed = 0;
  const view = renderPanel(
    <HoldToConfirmButton holdMs={0} holdingLabel="Holding" onConfirm={() => (confirmed += 1)}>
      Delete
    </HoldToConfirmButton>,
  );

  const button = view.container.querySelector("button") as HTMLButtonElement;
  const press = fireEvent.keyDown(button, { key: "Enter" });
  await frames();

  assert.equal(confirmed, 1);
  assert.equal(press, false, "the default activation should have been prevented");
  view.unmount();
});

test("letting go before the end confirms nothing", async () => {
  let confirmed = 0;
  const view = renderPanel(
    <HoldToConfirmButton holdMs={NEVER} holdingLabel="Holding" onConfirm={() => (confirmed += 1)}>
      Delete
    </HoldToConfirmButton>,
  );

  const button = view.container.querySelector("button") as HTMLButtonElement;
  fireEvent.keyDown(button, { key: " " });
  await frames();
  fireEvent.keyUp(button, { key: " " });
  await frames();

  assert.equal(confirmed, 0);
  view.unmount();
});

test("focus leaving mid-hold is a release", async () => {
  // Otherwise the fill keeps filling on a control nobody is pressing.
  const view = renderPanel(
    <HoldToConfirmButton holdMs={NEVER} holdingLabel="Holding" onConfirm={() => {}}>
      Delete
    </HoldToConfirmButton>,
  );

  const button = view.container.querySelector("button") as HTMLButtonElement;
  fireEvent.keyDown(button, { key: " " });
  await frames();
  assert.equal(button.textContent?.includes("Holding"), true);

  fireEvent.blur(button);
  await frames();

  const holding = [...button.querySelectorAll("span")].find(
    (node) => node.textContent === "Holding",
  );
  assert.equal(holding?.getAttribute("aria-hidden"), "true");
  view.unmount();
});

test("both labels stay in the box, so the hold cannot resize the control", async () => {
  // Rendered into one grid cell: the button is sized for the longer of the two
  // before anything is pressed. Replacing the label in place — what the source
  // does — shifts everything beside it mid-press.
  const view = renderPanel(
    <HoldToConfirmButton holdMs={NEVER} holdingLabel="Holding" onConfirm={() => {}}>
      Delete
    </HoldToConfirmButton>,
  );

  const button = view.container.querySelector("button") as HTMLButtonElement;
  const labels = [...button.querySelectorAll("span")]
    .map((node) => node.textContent)
    .filter((text) => text === "Delete" || text === "Holding");

  assert.deepEqual(labels, ["Delete", "Holding"]);
  view.unmount();
});

test("only one label is the button's name at a time", async () => {
  const view = renderPanel(
    <HoldToConfirmButton holdMs={NEVER} holdingLabel="Holding" onConfirm={() => {}}>
      Delete
    </HoldToConfirmButton>,
  );

  const button = view.container.querySelector("button") as HTMLButtonElement;
  const named = () =>
    [...button.querySelectorAll("span")]
      .filter((node) => !node.hasAttribute("aria-hidden"))
      .map((node) => node.textContent)
      .filter((text) => text === "Delete" || text === "Holding");

  assert.deepEqual(named(), ["Delete"]);

  fireEvent.keyDown(button, { key: " " });
  await frames();

  // The name changing on the focused element is what reports the hold to
  // somebody who cannot see the fill.
  assert.deepEqual(named(), ["Holding"]);
  view.unmount();
});

test("a disabled button holds nothing", async () => {
  let confirmed = 0;
  const view = renderPanel(
    <HoldToConfirmButton
      holdMs={0}
      disabled
      holdingLabel="Holding"
      onConfirm={() => (confirmed += 1)}
    >
      Delete
    </HoldToConfirmButton>,
  );

  const button = view.container.querySelector("button") as HTMLButtonElement;
  fireEvent.keyDown(button, { key: " " });
  await frames();

  assert.equal(confirmed, 0);
  view.unmount();
});

test("unmounting mid-hold confirms nothing afterwards", async () => {
  // The source cancelled its frame and left its reset timer running, so a
  // control unmounted mid-hold kept a callback pointing at a tree that was
  // gone.
  let confirmed = 0;
  const view = renderPanel(
    <HoldToConfirmButton holdMs={NEVER} holdingLabel="Holding" onConfirm={() => (confirmed += 1)}>
      Delete
    </HoldToConfirmButton>,
  );

  fireEvent.keyDown(view.container.querySelector("button") as HTMLButtonElement, { key: " " });
  await frames();
  view.unmount();
  await frames();

  assert.equal(confirmed, 0);
});
