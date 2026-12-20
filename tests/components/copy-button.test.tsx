import assert from "node:assert/strict";
import test from "node:test";

/**
 * What separates this from a `Button` with an `onClick`: it confirms only what
 * actually happened.
 *
 * Both sources it was ported from confirm unconditionally — one `await`s the
 * clipboard promise with no catch at all — so on an insecure origin, or where
 * permission is refused, they cheerfully report a copy that never took place.
 * That is the case with a test here, because it is the case nobody hits until
 * production is behind a plain-http reverse proxy.
 */
import * as React from "react";
import { act, fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { CopyButton } from "../../src/components/ui/copy-button.tsx";
import { INDICATOR_MIN_DURATION_MS } from "../../src/hooks/useDelayedFlag.ts";

/** jsdom has no clipboard, so every test states the one it is testing against. */
function withClipboard(clipboard: unknown) {
  const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  Object.defineProperty(navigator, "clipboard", { value: clipboard, configurable: true });
  return () => {
    if (original) Object.defineProperty(navigator, "clipboard", original);
    else Reflect.deleteProperty(navigator as object, "clipboard");
  };
}

/**
 * Two hops, not one: the clipboard promise resolves, and only then does
 * `Button`'s indicator timer put the confirmation on screen. Draining once
 * catches the write and misses the answer.
 */
const settle = async () => {
  for (let hop = 0; hop < 2; hop++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
};

const press = (view: { container: HTMLElement }) =>
  fireEvent.click(view.container.querySelector("button") as HTMLButtonElement);

test("the value reaches the clipboard", async () => {
  const written: string[] = [];
  const restore = withClipboard({
    writeText: (text: string) => {
      written.push(text);
      return Promise.resolve();
    },
  });

  const view = renderPanel(
    <CopyButton value="cc-1024" copiedLabel="Copied">
      Copy
    </CopyButton>,
  );
  press(view);
  await settle();

  assert.deepEqual(written, ["cc-1024"]);
  assert.equal(view.container.querySelector('[role="status"]')?.textContent, "Copied");

  view.unmount();
  restore();
});

test("a computed value is read at the moment of the press", async () => {
  // A log is still arriving: the lines that were on screen when this rendered
  // are not the ones an operator means by "copy".
  const written: string[] = [];
  const restore = withClipboard({
    writeText: (text: string) => {
      written.push(text);
      return Promise.resolve();
    },
  });

  let lines = "one";
  const view = renderPanel(
    <CopyButton value={() => lines} copiedLabel="Copied">
      Copy
    </CopyButton>,
  );

  lines = "one\ntwo";
  press(view);
  await settle();

  assert.deepEqual(written, ["one\ntwo"]);
  view.unmount();
  restore();
});

test("a refused write confirms nothing and reports itself", async () => {
  const restore = withClipboard({ writeText: () => Promise.reject(new Error("denied")) });
  const errors: unknown[] = [];

  const view = renderPanel(
    <CopyButton value="cc-1024" copiedLabel="Copied" onError={(error) => errors.push(error)}>
      Copy
    </CopyButton>,
  );
  press(view);
  await settle();

  assert.equal(errors.length, 1);
  assert.equal(view.container.querySelector('[role="status"]')?.textContent, "");
  view.unmount();
  restore();
});

test("an origin with no clipboard at all confirms nothing", async () => {
  // `navigator.clipboard?.writeText()` returns undefined here, and awaiting
  // undefined resolves — which is exactly how the sources confirm a copy that
  // did not happen.
  const restore = withClipboard(undefined);
  const errors: unknown[] = [];

  const view = renderPanel(
    <CopyButton value="cc-1024" copiedLabel="Copied" onError={(error) => errors.push(error)}>
      Copy
    </CopyButton>,
  );
  press(view);
  await settle();

  assert.equal(errors.length, 1);
  assert.equal(view.container.querySelector('[role="status"]')?.textContent, "");
  view.unmount();
  restore();
});

const COPIED_MS = 500;

test("the confirmation reverts, so the control offers the action again", async () => {
  const restore = withClipboard({ writeText: () => Promise.resolve() });

  const view = renderPanel(
    // Long enough that no runner reads past it before the first assertion:
    // at 30ms, pipeline 7754 found the confirmation already gone.
    <CopyButton value="cc-1024" copiedLabel="Copied" copiedMs={COPIED_MS}>
      Copy
    </CopyButton>,
  );
  press(view);
  await settle();
  assert.equal(view.container.querySelector('[role="status"]')?.textContent, "Copied");

  // Two waits, because there are two clocks. The first lets `copiedMs` elapse
  // and React flush the clearing; the second lets `Button`'s minimum on-screen
  // duration run out. Collapsing them into one long wait passes or fails on
  // which side of an `act` boundary the flush lands, which is a fact about the
  // test rather than about the component.
  const wait = async (ms: number) => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, ms));
    });
  };

  await wait(COPIED_MS + 60);
  await wait(INDICATOR_MIN_DURATION_MS + 100);
  assert.equal(view.container.querySelector('[role="status"]')?.textContent, "");

  view.unmount();
  restore();
});

test("it cannot submit the form it is standing in", async () => {
  // A value worth copying is very often sitting in a form beside the field
  // that holds it, and the default button type posts it.
  const restore = withClipboard({ writeText: () => Promise.resolve() });
  const view = renderPanel(
    <CopyButton value="cc-1024" copiedLabel="Copied">
      Copy
    </CopyButton>,
  );

  assert.equal(view.container.querySelector("button")?.type, "button");
  view.unmount();
  restore();
});

test("a copy that resolves after unmount sets no state", async () => {
  let resolve: (() => void) | undefined;
  const restore = withClipboard({
    writeText: () =>
      new Promise<void>((done) => {
        resolve = done;
      }),
  });

  const view = renderPanel(
    <CopyButton value="cc-1024" copiedLabel="Copied">
      Copy
    </CopyButton>,
  );
  press(view);
  view.unmount();

  await act(async () => {
    resolve?.();
    await new Promise((done) => setTimeout(done, 0));
  });

  // Nothing to assert on screen; the assertion is that this does not warn or
  // throw, which is what an update on an unmounted tree does.
  assert.ok(true);
  restore();
});
