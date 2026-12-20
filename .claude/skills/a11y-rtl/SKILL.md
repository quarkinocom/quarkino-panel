---
name: a11y-rtl
description: Accessibility and bidirectional correctness — keyboard, semantics, focus, contrast, and writing CSS that works in both directions. Use when building any UI and as a review gate before a screen is called done.
---

# Accessibility & Bidirectionality

Quarkino is Persian-first. The panel is nonetheless **direction-agnostic**: it never assumes
LTR, and the default direction and locale are configuration. That is a deliberate call — a
panel that hardcodes a direction cannot be white-labelled.

## Where we are starting from

The forked template shipped **zero `aria-*` attributes and zero keyboard handlers** across
its entire interactive layer. Assume nothing inherited is correct until it has been ported
(see `component-standards`).

Direction is done: 183 physical-direction utilities across 48 files were converted to
logical ones, and `scripts/check-logical-properties.mjs` fails the build on a new one.

### Transforms are the part a sweep misses

Logical properties cover margins, padding, insets and text alignment. They do **not** cover
`translate-x`, and that is where a right-to-left layout actually breaks: an off-canvas drawer
and a switch knob both slide the wrong way with no CSS error to show for it. Those need an
explicit `rtl:` variant.

And the `rtl:` variant beats a breakpoint variant in the cascade. `-translate-x-full
rtl:translate-x-full` with `lg:translate-x-0` leaves the sidebar off-screen on desktop in
Persian — the breakpoint never wins. Scope the transform to the breakpoint that needs it
(`max-lg:`) instead of trying to override it higher up.

### A logical property is logical in *its own element's* direction

The half a sweep cannot find, because there is nothing physical to find. Two correct logical
properties on two elements, and they pointed at opposite sides of the same field:

```tsx
<div className="relative flex">          {/* rtl under fa */}
  <select className="absolute end-0" />  {/* end = left */}
  <input type="tel" className="ps-21" /> {/* start = LEFT — 84px on the wrong side */}
</div>
```

**Chromium's user-agent stylesheet sets `direction: ltr` on the input itself.** Measured one
input per type inside a `dir="rtl"` container, and it is narrower than people assume:

| `text` | `tel` | `email` | `number` | `url` | `search` | `password` | `date` |
|---|---|---|---|---|---|---|---|
| rtl | **ltr** | rtl | rtl | rtl | rtl | rtl | **ltr** |

Unconditional — not derived from the value, not from `:placeholder-shown` — and overridden by
an author `dir` attribute or an author `direction`. The same trap is waiting in
`rounded-s-*`, `border-s`/`border-e`, `ms-`/`me-` and `text-start`: every one of them is
resolved against the element's own `direction`, so joining a `tel` input to its adornment
with `rounded-s-lg` rebuilds the bug in the radius.

**Do not answer it with `dir="rtl"` on the input.** The UA is right about what it is doing —
a phone number is a Latin run, and bidi reordering carries the leading `+` to the far end of
it. The two fixes that hold:

- **Put no direction-sensitive utility on the element with its own direction.** Give the
  container the border, the radius and a `focus-within` ring, and make the control and its
  adornment ordinary flex siblings. Nothing then has to agree with anything, and it stays
  true whichever way a browser resolves the input.
- Where the two genuinely must be adjacent, write the direction-sensitive half on a
  **wrapper** — that inherits the panel's direction.

`scripts/check-logical-properties.mjs` cannot see this class of defect and is not being asked
to: it looks for physical utilities, and there are none. What it did find was one direction
away — the rule reads `.ts` as well as `.tsx` now, because the module a component is told to
put its direction logic in was the one file it never opened.

### Two idioms that must not be converted

- `left-1/2` paired with `-translate-x-1/2` centres an element. It is symmetric and correct
  in both directions; converting it breaks centring.
- Icons that encode a *thing* (trash, user, bell) do not flip. Icons that encode a
  *direction* (back, next, breadcrumb separator, disclosure chevron) do.

## Direction

- **Logical properties only.** `ms-`/`me-`, `ps-`/`pe-`, `start-`/`end-`, `text-start`.
  Never `ml-`, `pr-`, `left-0`, `text-left`.
- Direction is set once, high, from locale — not sprinkled per component.
- Radix positioning respects `DirectionProvider`; wrap the app in it rather than flipping
  `side`/`align` by hand at every call site.
- Things that are **not** mirrored: media controls, code blocks, chart axes with a real
  numeric direction, and Latin identifiers. Wrap those in `dir="ltr"` with
  `unicode-bidi: isolate`.
- Icons that encode direction (back, next, indent) must flip. Icons that encode a thing
  (trash, user) must not.

## Persian is cursive and caseless

Four utilities are wrong on text that can be Persian, and a Chromium
screenshot hides the worst of them:

| | on Persian |
|---|---|
| `uppercase` | does nothing, since the script has no case, but it still rewrites a Latin run inside a Persian label ("iOS" → "IOS") |
| `tracking-*` | **breaks the word.** CSS Text 3 lets a browser letter-space a cursive script by breaking its joins, and WebKit does. At 0.1em one label went 97.44 → 119.04px in WebKit, against +2.4px in Chromium and Firefox, which suppress it. Every iPhone saw gaps nobody here could |
| `small-caps` | has no Persian form |
| `break-all` | splits a joined word in the middle of a connection |

The W3C's Arabic and Persian layout requirements say the same thing from the
other side: a gap inside a word exists only after a letter that joins on one
side (dal, reh), never between joined letters.

**So a label that wants to shout in English says `eyebrow`** (case and
tracking) **or `caps`** (case only). Both are in `globals.css` and reset
themselves under an Arabic-script `lang`, so a new label cannot forget.
`tests/design-system/caseless-scripts.test.ts` refuses the raw utilities
anywhere else, and each exemption carries its reason: a shortcut's key legends
are Latin in every locale. A brand's wordmark is data in any script, so
`BrandLogo` tracks it only when it is not Arabic script.

**A paragraph in Persian takes `leading-prose`**. The type scale's line heights are
Latin ones, and Vazirmatn's ink is taller: at 1.43 its lines keep 2-3px apart against Latin's
5. The utility sets 1.7 under an Arabic-script `lang` and nothing otherwise, so an English page
does not move. It belongs on prose (a description, an empty or error body, a help topic, a
toast's text) and not on a label or a table row, which are one line and stay dense.

And truncate with CSS (`truncate`, `line-clamp-*`), never with `.slice()`: a
slice counts UTF-16 units and can cut a letter from its joining form, or a
ZWNJ from the letter it separates.

## Numerals, dates and money

These are **locale concerns, not hardcodes**. Route every one through a formatter:

- Digits: Persian digits in a Persian locale, Latin in an English one. Never `.replace()` per
  call site.
- Calendar: Jalali where the locale asks for it. `flatpickr` and FullCalendar both need
  explicit configuration; neither does it by default.
- Alignment: numeric columns use `tabular-nums` so digits do not jitter on refresh.

## Keyboard

An enterprise operator lives in this panel. Assume they never touch the mouse.

- Everything actionable is reachable and operable by keyboard. If it responds to a click, it
  responds to Enter or Space.
- Focus is **always visible**, and the ring survives both themes.
- Dialogs trap focus, restore it to the trigger on close, and Escape closes the topmost only
  — not every open layer.
- **Off-screen is not absent.** A closed drawer translated out of view is still in the tab
  order and the accessibility tree unless something says otherwise; the sidebar was ten
  invisible Tab stops before every admin page on a phone. It is `invisible` below
  `lg` while closed — CSS, so right on the server's first paint — takes focus when it opens,
  gives it back to the toggle when it closes, and shuts on Escape or on a link followed. A
  rail that hides its labels keeps them as `sr-only` text: an icon is not a name, and a
  tooltip is not one either.
- Menus, tabs, trees and listboxes use roving tabindex with arrow keys, Home/End, and
  typeahead. Radix provides this; hand-rolled equivalents historically do not.
- A skip link to main content exists on every page. It is `SkipLink`, rendered once by the
  root layout as the first tab stop, and it jumps to `#main-content` — which is
  `MainContent`, the one `<main>` each layout renders. A layout that writes its own `<main>`
  breaks the link and puts two main landmarks on the page.
- **Focus is never left under the chrome** (2.4.11). The sticky header and the bottom bar
  publish their measured heights (`usePublishedHeight`), the page turns them into
  `scroll-padding`, and `useFocusClearance` moves a focused control in `<main>` clear of both.
  The second half is not optional: Chromium's scroll-on-focus only asks whether a control is
  inside the *viewport*, so one tabbed onto 20px above the bottom of a phone stayed 30px
  under the bar with the padding in place.

## Semantics

- Native elements first. A `<button>` beats a `<div role="button">` every time.
- **A `<button>` takes phrasing content only**. A heading inside one is not a heading —
  the button's content is flattened into its name — and a `<div>` inside one is repaired
  differently by every parser. A clickable card keeps its title a heading by putting the control
  *in* the title and stretching it over the card (`CardTarget`); a clickable row's parts render
  spans. `e2e/content-model.spec.ts` walks every route and every catalogue entry for a block
  element under a phrasing-only one.
- Every control has an accessible name. An icon-only button needs `aria-label`; an SVG that
  is decoration needs `aria-hidden`.
- **A name contains the words the control shows** (WCAG 2.5.3, Label in Name). A
  voice-control user says what they see, so a button reading "Body" and called "Paragraph
  style" cannot be pressed by voice. Where a label names a control that displays something —
  a picker showing its date, a toolbar menu showing its style, a step marker showing "2" —
  name it with `aria-labelledby` over the visible words and the label, and never let an
  `aria-label` or a `<label>` replace the content. `trigger-name.ts` does it for the pickers
  and `Toolbar` for any item with `text`; the sweep runs `label-content-name-mismatch` by
  name.
- Live regions announce what happened without stealing focus: toasts, bulk results, async
  validation.
- Tables use real `<th>` with `scope`, and a caption or `aria-label` naming the list.
- **A scroller a keyboard can reach is a named region**. A box that scrolls needs a
  tab stop, or a keyboard never sees its end; a tab stop with no role and no name is a
  `<div>` a screen reader announces as nothing. So a stop is `scrollRegion(name)` from
  `src/components/ui/scroll-region.ts` — `tabIndex`, `role="region"` and the name together —
  and `scrollRegionWhen(scrolls, name)` where the box only sometimes scrolls, because a box
  that does not scroll is neither a stop nor a landmark. `region` because it is the only role
  axe accepts on a focusable scroller that does not claim to be something else (`group` is
  not on the list). The name says **what** is scrolled — the table, the chart, the deck —
  because a named region is a landmark, and two landmarks with one name is
  `landmark-unique`. That is how the rule found five dialogs built from `ModalHeader` /
  `ModalBody` / `ModalFooter` without `layout="sections"`: each was two scrollers, one inside
  the other, both called "Content". `tests/components/modal-sections.test.ts` holds that now.
  `LogTail` needs none of this: `role="log"` is already a valid scroller.

## Contrast and motion

- Text meets WCAG AA (4.5:1 body, 3:1 large) in **both** themes. Check the dark theme
  separately; it is where contrast usually fails.
- Never signal state by colour alone — a status needs a label or shape too.
- `prefers-reduced-motion` disables transitions, count-ups and autoplay.

## Review gate

Before a screen is done: tab through it end to end, both directions, both themes, no mouse.
If you get stuck or lost, so will an operator.

## Related

- Which primitives give this for free: `component-standards`.
- Field-level association: `schema-forms`.
- Focus across stacked layers and windows: `window-manager`.
