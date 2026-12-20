import assert from "node:assert/strict";
import test from "node:test";

import { chordMatches, resolveChord, type ChordEvent } from "../../src/lib/chords.ts";

/**
 * The half that can be wrong. `Kbd` draws whatever it is handed, so everything
 * that decides *what* a Mac reader is shown, and what a screen reader is told,
 * is decided here — where jsdom is not needed and a wrong answer is visible.
 */

test("Mod is Cmd on a Mac and Ctrl everywhere else", () => {
  assert.deepEqual(resolveChord("Mod+B", true), { printed: "⌘B", keyshortcuts: "Meta+B" });
  assert.deepEqual(resolveChord("Mod+B", false), { printed: "Ctrl+B", keyshortcuts: "Control+B" });
});

test("a Mac chord is set solid, so Kbd draws it as one key", () => {
  // `Kbd` splits on `+`. This string is what decides one key or three, which
  // is why the platform and the spelling are resolved in the same place.
  assert.equal(resolveChord("Mod+Shift+S", true).printed.includes("+"), false);
  assert.equal(resolveChord("Mod+Shift+S", false).printed, "Ctrl+Shift+S");
});

test("the modifiers are put in Apple's order, not the order they were written", () => {
  // ⌃⌥⇧⌘, the order every Mac menu uses — and `Mod` is written first.
  assert.equal(resolveChord("Mod+Shift+S", true).printed, "⇧⌘S");
  assert.equal(resolveChord("Mod+Alt+Shift+K", true).printed, "⌥⇧⌘K");
});

test("aria-keyshortcuts takes tokens, which is not what is printed", () => {
  // The reader who cannot see the glyph is told `Meta`, never `⌘`.
  const mac = resolveChord("Mod+Shift+S", true);
  assert.equal(mac.keyshortcuts, "Meta+Shift+S");
  assert.equal(mac.keyshortcuts.includes("⌘"), false);
});

test("a chord with no Mod means the same thing on both platforms", () => {
  // `Esc` is `Esc`, and a caller who wrote `Ctrl` meant Ctrl.
  assert.deepEqual(resolveChord("Esc", true), { printed: "Esc", keyshortcuts: "Esc" });
  assert.equal(resolveChord("Control+B", true).printed, "⌃B");
  assert.equal(resolveChord("Control+B", true).keyshortcuts, "Control+B");
});

test("a lone plus is a key, and a plus inside a chord is not expressible", () => {
  // `+` is both the separator and a key somebody has to press. Alone it
  // survives, because a single-character chord is never split — the rule `Kbd`
  // already has, kept here so the two agree.
  assert.equal(resolveChord("+", false).printed, "+");

  // Inside a chord it does not, and this asserts the limitation rather than
  // hiding it: `Mod++` is the browser's zoom-in chord and it comes back as
  // `⌘`. `Kbd` loses it the same way and no call site writes one, so the two
  // are consistently limited rather than inconsistently repaired. A fix
  // belongs in both at once, with a spelling that is not `+`.
  assert.equal(resolveChord("Mod++", true).printed, "⌘");
});

const press = (key: string, held: Partial<Omit<ChordEvent, "key">> = {}): ChordEvent => ({
  key,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  ...held,
});

test("Mod is ⌘ on a Mac and Ctrl elsewhere, and never both", () => {
  assert.equal(chordMatches(press("k", { metaKey: true }), "Mod+K", true), true);
  assert.equal(chordMatches(press("k", { ctrlKey: true }), "Mod+K", true), false);
  assert.equal(chordMatches(press("k", { ctrlKey: true }), "Mod+K", false), true);
  assert.equal(chordMatches(press("k", { metaKey: true }), "Mod+K", false), false);
  assert.equal(chordMatches(press("k", { ctrlKey: true }), "Control+K", true), true);
});

test("a modifier the chord does not name must not be held", () => {
  assert.equal(chordMatches(press("/"), "/", false), true);
  assert.equal(chordMatches(press("/", { ctrlKey: true }), "/", false), false);
  assert.equal(chordMatches(press("k", { ctrlKey: true, altKey: true }), "Mod+K", false), false);
  assert.equal(chordMatches(press("k", { ctrlKey: true, altKey: true }), "Mod+Alt+K", false), true);
});

test("Shift is free on a lone printable key and exact on a chord", () => {
  // `?` is Shift on one layout and not on another; it is the character that counts.
  assert.equal(chordMatches(press("?", { shiftKey: true }), "?", false), true);
  assert.equal(chordMatches(press("k", { ctrlKey: true, shiftKey: true }), "Mod+K", false), false);
  assert.equal(
    chordMatches(press("k", { ctrlKey: true, shiftKey: true }), "Mod+Shift+K", false),
    true,
  );
});

test("a different key, or a chord that names no key, never matches", () => {
  assert.equal(chordMatches(press("j", { ctrlKey: true }), "Mod+K", false), false);
  assert.equal(chordMatches(press("Control", { ctrlKey: true }), "Mod", false), false);
});
