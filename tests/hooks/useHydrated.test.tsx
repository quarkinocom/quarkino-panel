import assert from "node:assert/strict";
import test from "node:test";

/**
 * Whether a component is live yet: `false` in the server's HTML and through
 * hydration, `true` once React has the page, and `true` at once when there was
 * nothing to hydrate. A form that takes a secret is closed on the first answer,
 * so the moment it reports matters.
 */
import * as React from "react";
import { act } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";

import { useHydrated } from "../../src/hooks/useHydrated.ts";
import { renderPanel } from "../support/render.tsx";

function Reading() {
  return <span data-testid="live">{useHydrated() ? "live" : "not yet"}</span>;
}

test("the server's HTML is not live", () => {
  assert.match(renderToString(<Reading />), /not yet/);
});

test("hydration starts where the server left off, and then goes live", async () => {
  const host = document.createElement("div");
  host.innerHTML = renderToString(<Reading />);
  document.body.append(host);
  const errors: unknown[] = [];
  let root: ReturnType<typeof hydrateRoot> | undefined;
  await act(async () => {
    root = hydrateRoot(host, <Reading />, { onRecoverableError: (error) => errors.push(error) });
  });
  assert.equal(host.textContent, "live");
  assert.deepEqual(errors, [], "the server and the browser disagreed");
  await act(async () => root!.unmount());
  host.remove();
});

test("a component the browser draws on its own is live at once", () => {
  const view = renderPanel(<Reading />);
  assert.equal(view.getByTestId("live").textContent, "live");
});
