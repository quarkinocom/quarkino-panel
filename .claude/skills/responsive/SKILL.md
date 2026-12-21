---
name: responsive
description: Breakpoints that carry real decisions, and the app-like mobile experience — bottom navigation, touch targets, and how each surface reshapes rather than shrinks. Use when building any screen, and as a review gate before one is called done.
---

# Responsive

On a phone this panel should feel like an application, not a desktop page squeezed down. That
is a different design, not a smaller one, and the difference has to be decided per surface
rather than left to whatever `flex-wrap` does.

## The breakpoints that carry decisions

Eight are declared in `globals.css`. Only four are load-bearing — measured across the existing
components:

They are declared in **rem**: `lg` is `64rem`, which is 1024px at the browser's
default 16px and 2048px for a reader who has set 32px. That is the point. A reader with
larger text needs the layout a smaller window gets, and with px breakpoints a 1280 window
kept the desktop header at twice the size and ran it 740px off the edge. In a media query a
rem is the browser's default size, which `--app-density` never touches, so a denser panel
still reaches its desktop layout at the same window width. The px figures below are at the
default.

| Breakpoint | Uses | What it decides |
|---|---|---|
| `lg` 1024px | 79 | **The main one.** Sidebar versus mobile shell; the panel becomes a desktop panel |
| `sm` 640px | 38 | Stacked versus side-by-side within a region |
| `xl` 1280px | 16 | Room for a secondary column — filters, metadata |
| `md` 768px | 2 | Tablet adjustments; use sparingly |

`2xsm`, `xsm`, `2xl` and `3xl` are declared and effectively unused. **Do not reach for them**
to solve a layout problem — a design needing seven breakpoints is a design that has not
decided what it is. If one becomes genuinely necessary, say why in the pull request.

Three states are what actually need designing: **phone** (below `lg`), **desktop**
(`lg` and up), and **wide** (`xl` and up, where a secondary column fits).

## The mobile shell

Below `lg`, the panel is an app:

- **A bottom navigation bar**, not a hidden drawer. The primary destinations are one thumb-reach
  away rather than behind a hamburger.
- **Four to five items**, no more. A bottom bar with seven items is a menu that has been moved
  to the bottom.
- **Two destinations, *Create*, the inbox, and the menu**, which opens the full navigation tree
  as a sheet. The destinations are home and what the operator pinned first; the server says what
  they may create, and with nothing to create there is no button.
- **The bar is for the menu's own pages.** A page under one of them has a way back at its head
  and its own actions at its foot, and the bar would sit on them.
- **One navigation source.** The bar and the desktop sidebar both render from the navigation
  registry — one tree, two presentations. Two hardcoded arrays drift within a week.
- The bar respects **safe-area insets** on notched devices. Nothing in the repo handles them
  today, so it will not happen by accident.
- Badges surface on the bar the same way they do in the sidebar; a phone user must not lose
  the signal telling them where work is waiting.

## Touch

- **44 × 44 CSS pixels** is the target size for anything primary. 24 × 24 is the absolute floor
  for inline targets inside text, and needing it is a hint the layout is too dense for a phone.
- **Both are tokens that ignore the density**: `--tap-target` (44) and `--target-min` (24,
  WCAG 2.2's 2.5.8). A floor spelled on the spacing scale shrinks with `--app-density` — a
  `size-6` carousel dot was 20.4px at 0.85, and five components failed 2.5.8 at a *mouse* that
  way. Floor a box on `--target-min` at every pointer; `axe`'s `target-size` measures the
  box, so a pseudo-element cannot satisfy it.
- **Which controls reach 44 on a coarse pointer**, and how, measured with `elementFromPoint` —
  never the bounding box, which reports `Checkbox`, the control that solved it, as the failure:

  | reaches 44 | how |
  |---|---|
  | `Button` (every size) | its base floor, `pointer-coarse:min-*-(--tap-target)` |
  | `Checkbox`, `Switch`, `Badge`'s remove, `OverflowGroup`'s *+N*, `DataTable`'s row disclosure | a span from `hit-slop.ts` |
  | `Slider`, `Rating` | padding, because they write a value |
  | radio, a swatch, a combobox chip's remove, its clear, a tree expander, a sort header, `RichTextField`'s buttons | `tap-area` — an `::after` that reaches `--tap-target`, only on a coarse pointer |
  | carousel dots and arrows, the header's and the bottom bar's controls | drawn at `--tap-target` under `pointer-coarse:` |

  Where two reaches meet, the control painted later wins the overlap, so a `tap-area` beside
  another target measures less than 44 — the sort header is 40 over the row beneath it. What
  it owes is 24, and `e2e/targets.spec.ts` holds that for a checkbox and a sort header. Every
  other interactive target is at least `--target-min` on any pointer.
- **At least 8px between adjacent targets.** Two correctly sized buttons touching each other
  are still one mis-tap.
- **Every hover affordance has a tap equivalent.** Below `lg` there is no hover — a tooltip
  that only appears on hover is information that does not exist on a phone. Row actions hidden
  until hover need a visible affordance or a long-press with a discoverable alternative.
- Do not attach meaning to gestures the platform already owns — a horizontal swipe on a
  scrollable region belongs to the region.

## How each surface reshapes

Reshaping means changing the presentation. Shrinking means keeping it and making it smaller.
Only the first is acceptable.

**A wide table** does not become a tiny table. Below `lg` each row becomes a card carrying the
two or three fields that identify it plus its status; the rest lives on the detail page. Where
the full grid is genuinely needed, it scrolls horizontally **inside its own container** with
the identifying column pinned — and the page body still never scrolls sideways.

**A multi-column form** collapses to one column. Field groups stay grouped; a two-column form
that becomes one long undifferentiated list has lost its structure. Long forms get a sticky
submit so the primary action is always reachable.

**A detail page with tabs** keeps its tabs, scrolling them horizontally if they do not fit. The
metadata column becomes a block **above** the tabs rather than squeezing beside them — who and
when is what an operator checks first on a small screen.

**A reshape moves the drawing, never the document**. There is one DOM order, and it is
the order a keyboard and a screen reader get at every width; write it in the order the widest
layout is read, and move things visually for the narrow one (`max-lg:order-first`), never the
other way round. `DetailShell` did the opposite — metadata first in the document,
`lg:flex-row-reverse` to put it at the end of a wide screen — so focus visited the side column
before the record on every desktop. Where the two orders part on a phone, say which one the
document keeps and why at the call site; `e2e/landmarks.spec.ts` holds `DetailShell`'s.

**Filters** move behind a sheet with a count badge, so the operator can see how many are active
without opening it.

**Floating windows** do not exist on a phone. Below `lg` the window system degrades to one
full-screen view with a switcher, and move and resize controls are **hidden rather than shown
and inert** — see `window-manager`.

## Installability

The panel is **not a PWA today** and this is a deliberate deferral, not an oversight. There is
no manifest and no service worker.

The reason: an offline-capable admin panel over two live backends raises questions — what is
cached, what a stale capability set means, what happens to a queued mutation — that are not
worth answering before the panel does anything. Revisit it when there is a real request from
an operator, and treat it as its own issue rather than a checkbox.

What the base does owe now: the mobile shell must be good enough that installing it would be
worth doing.

## Direction and mobile interact

Both, together, are the combination people forget:

- The bottom bar mirrors: item order follows reading direction.
- Drawers and sheets enter from the direction-appropriate edge.
- Swipe affordances flip with direction.
- The "more" affordance and any back gesture sit on the correct side.

Checking a screen at 375px in LTR does not tell you it works at 375px in RTL.

## Review gate

Before any screen is done, look at it at:

- **320px** — WCAG 1.4.10's reflow floor; nothing scrolls sideways here either
- **375px** — the smallest phone that matters; both directions
- **768px** — tablet; the awkward middle where a layout is neither
- **1440px** — the working desktop size
- **1920px** — does it use the space or strand content in a narrow column?

And on the phone size specifically: is every target thumb-sized, is the primary action
reachable without scrolling, and does anything depend on hover?

**What a gate already holds.** `e2e/route-reflow.spec.ts` loads every route at 320,
375, 768, 1024 and 1280, in `en` and in `fa`, and fails naming the widest thing that hangs off
the edge. The catalogue's sideways gate measures the same way, with the same function. It also
holds that a tap at 375 reaches the control it lands on, and that the dashboard's layout shift
stays under 0.1. Two findings from it are worth knowing before building a screen:

- **An `sr-only` inside a scroller is not inside the scroller.** It is `position: absolute`, so
  it is clipped only if the scroller is in its containing-block chain. Put `relative` on the
  scroller, or on whatever holds the note. `TableScroll` and `NumberValue` both are now. It
  cost `/basic-tables` 255px at 1024, the one width where its table is neither cards nor fits.
- **A chart loaded with `dynamic()` needs a room that outlives its skeleton.** For one frame
  `react-apexcharts` is mounted and empty, so a skeleton alone collapses and regrows, which
  scored worse than nothing. `ChartCanvas` reserves; a hand-rolled chart must too.

## Related

- Where the bottom bar's items come from: the navigation registry.
- Mobile behaviour of the window system: `window-manager`.
- Flow and IA: `ux`. Visual execution: `ui`. Direction rules: `a11y-rtl`.
