import assert from "node:assert/strict";
import test from "node:test";

/**
 * The harness, tested against itself.
 *
 * A render helper that silently drops a provider looks exactly like one that
 * does not — until a component reads a context nobody supplied and renders its
 * own translation key. So the helper is asserted on directly: the two things
 * most easily lost are direction and locale, and they are the two the app
 * derives from a single setting.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { StatusChip } from "../../src/components/ui/status-chip.tsx";

test("a locale brings its direction with it", () => {
  const en = renderPanel(<StatusChip tone="success">Live</StatusChip>);
  assert.equal(en.container.querySelector("[dir]")?.getAttribute("dir"), "ltr");
  assert.equal(document.documentElement.dir, "ltr");
  en.unmount();

  const fa = renderPanel(<StatusChip tone="success">زنده</StatusChip>, { locale: "fa" });
  assert.equal(fa.container.querySelector("[dir]")?.getAttribute("dir"), "rtl");
  assert.equal(document.documentElement.dir, "rtl");
  assert.equal(document.documentElement.lang, "fa");
  fa.unmount();
});

test("the theme is where a component looks for it", () => {
  // `useThemeVersion` watches the class on <html>, so a helper that set the
  // theme anywhere else would leave every chart resolving light tokens in a
  // dark test.
  const dark = renderPanel(<StatusChip tone="info">x</StatusChip>, { theme: "dark" });
  assert.equal(document.documentElement.className, "dark");
  dark.unmount();
});

test("layered surfaces have somewhere to portal to", () => {
  const { layerRoot } = renderPanel(<span>x</span>);
  assert.ok(layerRoot.isConnected);
  assert.equal(layerRoot.parentElement, document.body);
});

test("the network is closed, and says which seam to use instead", () => {
  assert.throws(
    () => (globalThis as unknown as { fetch: () => unknown }).fetch(),
    /Transport|seam/,
  );
});
