/**
 * The browser a component test renders into.
 *
 * Loaded through `--import`, not imported by a test file, and that ordering is
 * the point: React Testing Library reads `document` when its module is
 * evaluated, and a test file's own `import` statements are hoisted above any
 * setup code it might run. Bootstrapping the DOM from inside a test is
 * therefore too late by construction — the failure is a null `document` in
 * somebody else's module, which reads as a broken library rather than as a
 * missing setup step.
 *
 * Everything below is either a browser API jsdom does not implement or one a
 * test must not be allowed to reach.
 */
import assert from "node:assert/strict";

import { JSDOM } from "jsdom";

import "./no-chart-hook.mjs";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost/",
  // Gives jsdom `requestAnimationFrame` and a few timing APIs; the ones it
  // still lacks are filled in below.
  pretendToBeVisual: true,
});

const globals = globalThis as unknown as Record<string, unknown>;

/**
 * Node's own web classes, read once before jsdom's replace the globals below.
 *
 * Node builds `WebSocket` and the events it sends lazily, the first time one
 * is read, as `class MessageEvent extends Event` against whatever `Event` the
 * global then is. Once the loop below has run, that is a *bound* copy of
 * jsdom's, and a bound function has no `prototype`, so the first module to
 * reach for them (Next's headers adapter, in every screen test; a stubbed
 * `fetch` answering with a `Response`, in the sign-in tests) threw "Class
 * extends value does not have valid prototype property undefined". jsdom 30
 * happened to read them while it loaded; jsdom 31 does not, so this does.
 */
for (const key of [
  "fetch",
  "Request",
  "Response",
  "Headers",
  "FormData",
  "WebSocket",
  "MessageEvent",
  "CloseEvent",
  "EventSource",
]) {
  void globals[key];
}

const windowGlobals = dom.window as unknown as Record<string, unknown>;

/**
 * Put a stub where both spellings find it.
 *
 * Assigning to `globalThis` alone was not enough, and the gap was invisible
 * until a component reached for the other spelling: `globals.window` *is*
 * jsdom's window, so `matchMedia(query)` resolved to the stub while
 * `window.matchMedia(query)` — which is what a hook that means "ask the
 * browser" actually writes — was `undefined`. Two components already used that
 * form; neither had a test that rendered them, so nothing said so.
 */
function define(key: string, value: unknown): void {
  globals[key] = value;
  windowGlobals[key] = value;
}

for (const key of [
  "window",
  "document",
  "navigator",
  "location",
  "history",
  "HTMLElement",
  // Radix's focus scope asks `element instanceof HTMLInputElement` before it
  // restores a selection range, so this is needed by every surface that traps
  // focus — not only by the ones with an input in them.
  "HTMLInputElement",
  "SVGElement",
  "Element",
  "Node",
  "EventTarget",
  "Event",
  "CustomEvent",
  "KeyboardEvent",
  "MouseEvent",
  "PointerEvent",
  "DOMRect",
  "getComputedStyle",
  "requestAnimationFrame",
  "cancelAnimationFrame",
  // Not decoration. `CSS.escape` builds the selector `SchemaForm` uses to
  // focus the first invalid field, `DOMParser` is what `sanitizeHtml` walks
  // with, and `URL` and `Blob` are the object-URL path in the media field.
  // Each was found by a component throwing `X is not defined` at the moment it
  // was exercised — which is the harness failing, not the component.
  "CSS",
  "DOMParser",
  "URL",
  "Blob",
  "FileReader",
  "MutationObserver",
  // Radix's `Select`, and the same shape as every entry above: found by the
  // component throwing on mount the first time a test rendered one. It builds
  // its *closed* content inside an off-document `DocumentFragment` — which is
  // how the trigger knows the selected option's content before anybody has
  // opened the list — and walks up to an `HTMLFormElement` to decide whether
  // the hidden native select needs a change event. Neither is optional:
  // without them no test can reach a select at all.
  "DocumentFragment",
  "HTMLFormElement",
  // `saveLayout` names its loop variable `window`, so it writes through
  // `globalThis.localStorage` — which, without this, is not jsdom's storage
  // and not anything else, and the write vanished into its own try/catch
  "localStorage",
] as const) {
  const value = (dom.window as unknown as Record<string, unknown>)[key];
  // A class keeps its own `prototype`, which a bound copy has not: Radix reads the
  // DOM's native members off `Node.prototype` and `Element.prototype`.
  const bound = typeof value === "function" && !/^[A-Z]/.test(key);
  globals[key] = bound ? (value as () => unknown).bind(dom.window) : value;
}

/**
 * `NodeFilter`, and the reason it is down here rather than in the list above.
 *
 * Radix's focus scope walks the panel with `document.createTreeWalker(root,
 * NodeFilter.SHOW_ELEMENT, …)` to find what is tabbable, so **every** Radix
 * surface that traps or restores focus needs this — it surfaced on `Popover`
 * only because nothing had opened one in jsdom before.
 *
 * It cannot go through the loop. `NodeFilter` is an interface object, so
 * `typeof` says `function` and the loop would bind it — and `bind` does not
 * carry own properties, so `NodeFilter.SHOW_ELEMENT` would come back
 * `undefined`. That is the worse failure of the two: the walker would accept
 * every node instead of throwing, and the tab order would be quietly wrong
 * rather than loudly missing.
 */
define("NodeFilter", dom.window.NodeFilter);

/**
 * `matchMedia` is not in jsdom at all.
 *
 * Defaulting every query to `false` is deliberate rather than lazy: it is what
 * a server renders as, so a component that behaves differently under a media
 * query is being tested in its *base* state, and a test that wants the other
 * one says so with `setMediaQuery`.
 */
const mediaMatches = new Map<string, boolean>();

define("matchMedia", (query: string) => {
  const listeners = new Set<() => void>();
  return {
    matches: mediaMatches.get(query) ?? false,
    media: query,
    onchange: null,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    addListener: (listener: () => void) => listeners.add(listener),
    removeListener: (listener: () => void) => listeners.delete(listener),
    dispatchEvent: () => true,
  };
});

/** Make a media query true for the rest of this file's tests. */
export function setMediaQuery(query: string, matches: boolean): void {
  mediaMatches.set(query, matches);
}

/**
 * `ResizeObserver` is not in jsdom either, and three components measure with it.
 *
 * It never fires. A stub that invented sizes would have tests asserting
 * geometry jsdom does not compute — jsdom lays nothing out, so every rect is
 * zero — and a test that believes a made-up number is worse than one that does
 * not test geometry at all. Geometry is verified in the browser, which is what
 * `qa-qc` says it is for.
 */
define(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

define(
  "IntersectionObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  },
);

/** `scrollIntoView` is called by the palette, the tree and the tour. */
(dom.window.Element.prototype as unknown as Record<string, unknown>).scrollIntoView = () => {};

/**
 * Pointer capture, which jsdom does not implement at all.
 *
 * `Select` opens on `pointerdown` and then asks the trigger whether it still
 * holds the pointer before deciding what the `pointerup` meant. With the method
 * missing the handler throws inside React's event dispatch, which swallows it —
 * so the list simply never opened and the failure read as "unable to find
 * role=option", pointing at the assertion rather than at the harness. Reporting
 * `false` is the honest answer here: nothing in jsdom ever captures a pointer.
 */
const elementPrototype = dom.window.Element.prototype as unknown as Record<string, unknown>;
elementPrototype.hasPointerCapture = () => false;
elementPrototype.setPointerCapture = () => {};
elementPrototype.releasePointerCapture = () => {};

/** The address of a file in memory, which jsdom does not hand out. */
Object.assign(globals.URL as object, {
  createObjectURL: () => "blob:test",
  revokeObjectURL: () => {},
});

/**
 * A timer of half a minute or more is housekeeping, a saved file's address let go
 * of, and no test waits for one. It must not hold a finished file open either.
 */
const later = globalThis.setTimeout;
globals.setTimeout = Object.assign((...given: Parameters<typeof setTimeout>) => {
  const timer = later(...given);
  if ((given[1] ?? 0) >= 30_000) timer.unref();
  return timer;
}, later);

/**
 * The network, closed.
 *
 * jsdom ships a real `fetch`, so a component test that forgets its fixture
 * makes an actual request: it passes on a developer's machine, hangs in CI,
 * and the failure names a timeout rather than the missing seam. `testing` is
 * explicit that tests are deterministic and reach no network — this is that
 * rule with teeth, and the message says which seam to use instead.
 */
globals.fetch = () => {
  throw new Error(
    "A test tried to reach the network. Nothing in this base talks to a server directly — " +
      "pass a fixture Transport (src/lib/api/fixtures/), or the seam the component takes " +
      "(NotificationSource, PaletteSearch, ComboboxFetcher, TourDismissalStore).",
  );
};

/** React 19 wants this set before `act` is used. */
globals.IS_REACT_ACT_ENVIRONMENT = true;

/**
 * A comparison that finds an element fails in one line.
 *
 * On a failure `assert.equal` prints both values a thousand levels deep, and
 * React keeps its whole tree on every element it draws. So
 * `waitFor(() => assert.equal(screen.queryByRole("row"), null))`, whose first
 * polls are meant to fail, printed the tree at each of them: one test took
 * 32 GB and the machine down with it. The element is named by its markup
 * instead. `assert` ignores a value's own `inspect`, so it is done here.
 */
const isNode = (value: unknown): value is Node => value instanceof dom.window.Node;
const named = (value: unknown) =>
  isNode(value)
    ? ((value as Element).outerHTML ?? value.textContent ?? value.nodeName).slice(0, 300)
    : value;

for (const method of ["equal", "strictEqual", "deepEqual", "deepStrictEqual"] as const) {
  const compare = assert[method] as (...values: unknown[]) => void;
  (assert as unknown as Record<string, unknown>)[method] = (
    actual: unknown,
    expected: unknown,
    message?: string | Error,
  ) => {
    if (!isNode(actual) && !isNode(expected)) return compare(actual, expected, message);
    if (Object.is(actual, expected)) return;
    if (message instanceof Error) throw message;
    throw new assert.AssertionError({
      message,
      actual: named(actual),
      expected: named(expected),
      operator: "strictEqual",
    });
  };
}
