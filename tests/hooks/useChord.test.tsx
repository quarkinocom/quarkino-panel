import assert from "node:assert/strict";
import test from "node:test";

import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { useChord, useIsMac } from "../../src/hooks/useChord.ts";

/**
 * The platform sniff is one line, and it is the line that decides whether a
 * Mac reader is told to press a key their editor does not bind. It cannot be
 * proved in a browser here — `navigator.platform` is fixed for the run, and
 * overriding it after mount changes nothing because nothing re-renders — so it
 * is proved where the value can be set before the render.
 */

const withPlatform = <T,>(platform: string, body: () => T): T => {
  const original = Object.getOwnPropertyDescriptor(navigator, "platform");
  Object.defineProperty(navigator, "platform", { value: platform, configurable: true });
  try {
    return body();
  } finally {
    if (original) Object.defineProperty(navigator, "platform", original);
    else delete (navigator as unknown as Record<string, unknown>).platform;
  }
};

function Chord({ chord }: { chord: string }) {
  const { printed, keyshortcuts } = useChord(chord);
  return <button aria-keyshortcuts={keyshortcuts}>{printed}</button>;
}

test("a Mac is told to press Cmd, and the toolbar prints the glyph", () => {
  withPlatform("MacIntel", () => {
    const view = renderPanel(<Chord chord="Mod+B" />);
    const button = view.container.querySelector("button");
    assert.equal(button?.textContent, "⌘B");
    assert.equal(button?.getAttribute("aria-keyshortcuts"), "Meta+B");
    view.unmount();
  });
});

test("everywhere else it is Ctrl, in both halves", () => {
  withPlatform("Linux x86_64", () => {
    const view = renderPanel(<Chord chord="Mod+B" />);
    const button = view.container.querySelector("button");
    assert.equal(button?.textContent, "Ctrl+B");
    assert.equal(button?.getAttribute("aria-keyshortcuts"), "Control+B");
    view.unmount();
  });
});

test("the sniff reads the user agent when platform is empty", () => {
  // `navigator.platform` is deprecated and some browsers already return "".
  withPlatform("", () => {
    const view = renderPanel(<Probe />);
    // jsdom's user agent is not a Mac, so this is the negative half; the
    // positive half is that an empty platform must not throw.
    assert.equal(view.container.textContent, "no");
    view.unmount();
  });
});

function Probe() {
  return <>{useIsMac() ? "yes" : "no"}</>;
}
