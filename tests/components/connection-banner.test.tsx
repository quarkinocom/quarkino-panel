/**
 * The panel says when the browser believes the connection is gone, and
 * a request that failed offline says why.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderPanel } from "../support/render.tsx";
import { ConnectionBanner } from "../../src/components/ui/connection-banner.tsx";
import { ApiClient, type Transport } from "../../src/lib/api/transport.ts";
import { quarkinoAdapter } from "../../src/lib/api/adapters/quarkino.ts";

const live = (container: HTMLElement) => container.querySelector("[aria-live]")?.textContent;

test("online draws nothing; offline says 'may be'; back offers a refresh and does not do one", async () => {
  const refreshed: number[] = [];
  const user = userEvent.setup();
  const view = (online: boolean) => (
    <ConnectionBanner online={online} onRefresh={() => refreshed.push(1)} />
  );
  const { container, rerender } = renderPanel(view(true));
  assert.equal(screen.queryByRole("button"), null);
  assert.equal(live(container), "");

  rerender(view(false));
  assert.match(live(container) ?? "", /may be offline/);
  assert.equal(screen.queryByRole("button", { name: "Refresh" }), null);

  rerender(view(true));
  assert.match(live(container) ?? "", /connection is back/);
  assert.equal(refreshed.length, 0, "a reconnect refreshes nothing by itself");
  await user.click(screen.getByRole("button", { name: "Refresh" }));
  assert.equal(refreshed.length, 1);
  assert.equal(screen.queryByRole("button", { name: "Refresh" }), null);
});

test("dismissing lasts until the next change, and going offline again is news", async () => {
  const user = userEvent.setup();
  const { rerender } = renderPanel(<ConnectionBanner online={false} />);
  await user.click(screen.getByRole("button", { name: "Dismiss the connection notice" }));
  assert.equal(screen.queryByRole("button"), null);
  rerender(<ConnectionBanner online={true} />);
  rerender(<ConnectionBanner online={false} />);
  assert.ok(screen.getByRole("button", { name: "Dismiss the connection notice" }));
});

test("a request that never completed while offline names the connection", async () => {
  const failing: Transport = async () => {
    throw new TypeError("Failed to fetch");
  };
  const client = new ApiClient({
    baseUrl: "/api/backend",
    adapter: quarkinoAdapter,
    transport: failing,
    fallbackMessage: "The server did not answer.",
    offlineMessage: "You appear to be offline.",
  });
  const descriptor = Object.getOwnPropertyDescriptor(Navigator.prototype, "onLine");
  try {
    Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
    await assert.rejects(client.request({ method: "POST", path: "/x" }), {
      message: "You appear to be offline.",
    });
    Object.defineProperty(navigator, "onLine", { configurable: true, get: () => true });
    // Online, the same failure is the server's to explain: the hint only
    // decides the sentence when it says there is no network at all.
    await assert.rejects(client.request({ method: "POST", path: "/x" }), {
      message: "The server did not answer.",
    });
  } finally {
    delete (navigator as { onLine?: boolean }).onLine;
    if (descriptor) Object.defineProperty(Navigator.prototype, "onLine", descriptor);
  }
  void React;
});
