/**
 * A chord, resolved to the platform it will be pressed on.
 *
 * `Mod` is the only modifier worth writing down once: ProseMirror binds every
 * editor chord with it (`Mod-b`), and `prosemirror-keymap` resolves it to Cmd
 * on a Mac and Ctrl everywhere else. A declaration that says `Ctrl+B` is
 * therefore not a shortcut, it is a shortcut on one of the two platforms — and
 * this panel printed `Ctrl+B` beside a control a Mac binds to `⌘B`, along with
 * an `aria-keyshortcuts` that named the wrong modifier to the reader who
 * cannot see the printed one.
 *
 * **A Mac chord is not a Windows chord with different words.** Apple sets one
 * solid and in a fixed modifier order — `⇧⌘S`, never `⌘+⇧+S` — and `Kbd`
 * splits on `+`, so the resolved string is also what decides whether a reader
 * sees one key or three. That is why this returns a string per platform rather
 * than a list of keys for a caller to join.
 *
 * The two halves differ for a second reason as well: `aria-keyshortcuts` takes
 * token names in a spelling nobody prints — `Meta+Shift+S`, `Control+B` — so
 * the printed half and the announced half are computed together here rather
 * than being two declarations that can drift apart.
 */

/** What a chord looks like, and what a machine is told it is. */
export interface ResolvedChord {
  /** For `Kbd`. `⇧⌘S` on a Mac, `Ctrl+Shift+S` elsewhere. */
  printed: string;
  /** For `aria-keyshortcuts`. `Meta+Shift+S` on a Mac, `Control+Shift+S`. */
  keyshortcuts: string;
}

/**
 * Apple's order, and it is not the order people write chords in.
 *
 * Control, Option, Shift, Command, then the key — the sequence the Human
 * Interface Guidelines fix and every Mac menu uses. `Mod+Shift+S` is written
 * with the command key first and printed with it last, so the modifiers are
 * sorted rather than emitted in the order they were declared.
 */
const MAC_ORDER = ["Control", "Alt", "Shift", "Mod"] as const;

const MAC_GLYPH: Record<string, string> = {
  Mod: "⌘", // ⌘
  Shift: "⇧", // ⇧
  Alt: "⌥", // ⌥
  Control: "⌃", // ⌃
};

/** The token spelling `aria-keyshortcuts` takes, which is not what is printed. */
const ARIA_TOKEN = (modifier: string, mac: boolean) =>
  modifier === "Mod" ? (mac ? "Meta" : "Control") : modifier;

const isModifier = (part: string) => part in MAC_GLYPH;

/**
 * `resolveChord("Mod+Shift+S", true)` → `⇧⌘S` and `Meta+Shift+S`.
 *
 * A chord with no `Mod` in it resolves to itself on both platforms: `Esc` and
 * `↑ ↓` are the same key everywhere, and a caller that has deliberately
 * written `Ctrl` means Ctrl.
 */
export function resolveChord(chord: string, mac: boolean): ResolvedChord {
  // `Kbd`'s own rule, for the same reason: a lone `+` is a key somebody has to
  // press, and splitting a single-character string would throw it away. A `+`
  // *inside* a chord — the browser's `Mod++` zoom — is not expressible either
  // here or in `Kbd`, and the test says so: the two are consistently limited
  // rather than one of them being quietly repaired.
  const parts = chord.length === 1 ? [chord] : chord.split("+").filter(Boolean);
  const modifiers = parts.filter(isModifier);
  const keys = parts.filter((part) => !isModifier(part));

  const keyshortcuts = [...modifiers.map((m) => ARIA_TOKEN(m, mac)), ...keys].join("+");

  if (!mac) {
    // Written order, because there is no convention here to sort against —
    // Windows prints a chord in the order it is said.
    return {
      printed: parts.map((part) => (part === "Mod" ? "Ctrl" : part)).join("+"),
      keyshortcuts,
    };
  }

  const ordered = MAC_ORDER.filter((m) => modifiers.includes(m)).map((m) => MAC_GLYPH[m]);
  return { printed: [...ordered, ...keys].join(""), keyshortcuts };
}

/** The parts of a keyboard event a chord is matched on. */
export interface ChordEvent {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

/**
 * Whether a key press is the chord, written the way `resolveChord` reads one.
 *
 * `Mod` is ⌘ on a Mac and Ctrl elsewhere, and a modifier the chord does not
 * name must not be held: `/` is not `Ctrl+/`. Shift is the exception for a
 * printable key, because it is how some layouts reach one — `?` is Shift on
 * a US board and not on others — so a chord of one printable character
 * matches the character however it was typed.
 */
export function chordMatches(event: ChordEvent, chord: string, mac: boolean): boolean {
  const parts = chord.length === 1 ? [chord] : chord.split("+").filter(Boolean);
  const modifiers = new Set(parts.filter(isModifier));
  const key = parts.find((part) => !isModifier(part));
  if (key === undefined || event.key.toLowerCase() !== key.toLowerCase()) return false;

  const wantsMeta = modifiers.has("Mod") && mac;
  const wantsControl = (modifiers.has("Mod") && !mac) || modifiers.has("Control");
  if (event.metaKey !== wantsMeta || event.ctrlKey !== wantsControl) return false;
  if (event.altKey !== modifiers.has("Alt")) return false;
  const printable = key.length === 1 && modifiers.size === 0;
  return printable || event.shiftKey === modifiers.has("Shift");
}
