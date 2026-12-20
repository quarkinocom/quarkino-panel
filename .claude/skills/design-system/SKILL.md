---
name: design-system
description: The token layer on Tailwind v4 — semantic tokens, light/dark theming, and white-label branding bound at runtime from the backend. Use when adding a primitive, defining or changing a token, styling any screen, or wiring branding.
---

# Design System

One token layer in `src/app/globals.css`, consumed by every surface.
**No component ever carries a hex value or an arbitrary Tailwind value.**

## Three tiers

1. **Primitive palette** — raw scales in `@theme` (`--color-brand-*`, greys, status).
   Fixed across themes.
2. **Semantic tokens** — `--color-background`, `--color-surface`, `--color-surface-raised`,
   `--color-foreground`, `--color-foreground-muted`, `--color-foreground-subtle`,
   `--color-border`, `--color-ring`, `--color-primary`, `--color-success` / `-warning` /
   `-danger` / `-info` and their `-subtle` pairs. Declared in `@theme` as `var(--app-*)`
   indirections whose values live in `:root` (light) and `.dark`.
3. **Component classes** — reference semantic tokens only.

A component that needs a colour the semantic layer does not have is telling you the
semantic layer is incomplete. Add the token; do not reach for the primitive scale.

The payoff is that a component stops carrying its own dark mode. `text-gray-800
dark:text-white/90` becomes `text-foreground`; `bg-white dark:bg-gray-900` becomes
`bg-surface`. Two classes and a theme assumption collapse into one class with none.

### `@theme static` is deliberate

Tailwind v4 emits only the theme variables some generated utility happens to use. A base
whose branding is bound at runtime cannot rely on that — you cannot override a variable that
was pruned for being unused at build time. `@theme static` keeps every token in the cascade.
This was found by measuring: `--color-background` resolved to empty until it was set.

### Dark is not an inversion

`.dark` re-binds the same names to different relationships. Surfaces separate by lightness
rather than by border, and foreground steps back from pure white so it does not glare on a
near-black ground.

## Theming

Dark mode is a `.dark` class on `<html>`, applied **pre-paint** by an inline script in
`src/app/layout.tsx` (`themeInitScript` in `src/context/theme-init.ts`) and persisted in
`localStorage`. `<html>` carries `suppressHydrationWarning` because of it.

**The default is the system, not light**. A stored `dark` or `light` is the operator's
choice and wins; nothing stored means `prefers-color-scheme` decides — at the first paint, and
while the panel is open, since `ThemeProvider` follows a system change until a choice exists.
The toggle keeps two states, so *no choice* is the third and nobody has to find a setting to
get the right theme; following the system never writes storage. The rule is written twice —
the script's text, which the CSP allows by hash, and `prefersDark()` for code — and
`tests/lib/theme-init.test.ts` runs the text and the function over every case so they cannot
part. The toggle announces `aria-pressed` from the painted class, so a dark that came from the
system is announced as dark too.

**Dark is a screen theme**. The `.dark` token block sits inside `@media not print`, the
`dark:` variant is screen-only the same way, and the branding path wraps its own `.dark` rule —
so paper is light whatever the operator chose. A printed page is the content column: the shell
takes `print:hidden` where it is drawn, and a small `@media print` block at the end of
`globals.css` owns what no component does — the layer root, a table's header repeated on every
page and no row split, and an external link's destination. A `print:` utility that has to beat a
breakpoint utility needs `!`: `lg:` is emitted after `print:` at the same specificity.
`e2e/print.spec.ts` holds the computed styles and `visual.spec.ts` has one printed page.

**The browser's own chrome is the header's surface**: `theme-color` per scheme and
the manifest's `background_color` come from `src/lib/branding/chrome.ts`, which has to write them
as literals because neither a `<meta>` nor a manifest can read a custom property.
`tests/lib/chrome-colors.test.ts` holds them to what `globals.css` resolves `--app-surface` to,
so moving the surface names that file. The manifest's `theme_color` is the brand's `primary`.

Never define a colour only inside a `.dark` block. Every token gets its light value on
`:root` first; `.dark` only *re-binds* existing names.

## White-label — branding is runtime data, not a constant

Quarkino Core exposes `GET /config/` — *"Public white-label config: enabled features +
branding theme + settings"* — and `GET /settings/` for logos as `/media` URLs. Branding
therefore arrives **at boot**, and the panel binds CSS variables from it.

- `src/config/brand.ts` is the **fallback**, not the source of truth. It supplies the name,
  mark and copyright holder until the backend answers.
- The logo is read through `BrandLogo`, which renders the mark as an image and the wordmark
  as text. A second brand needs one image and one string — never a new set of SVGs.
- A fork that has no branding endpoint simply never overrides the fallback. That is a
  supported configuration, not a degraded one.

### The delivered mechanism

`BRANDING_CONFIG_URL` names the endpoint. **The panel never hardcodes a path** — the source is injected by configuration. Unset is the
fallback-only arrangement above.

`src/lib/branding/load.ts` fetches it **on the server**, in the root layout. That is what
removes the flash rather than shortening it: the resolved variables are in the first HTML the
browser parses, so the fallback brand is never painted at all. The cost is that a config
change lands on the next request, not the next render, which for branding is the right trade.

`src/lib/branding/validate.ts` is an **allowlist parser**, not a sanitiser. A colour is
`#rgb`/`#rrggbb`/`#rrggbbaa` or it is dropped; `rgb()` and `oklch()` are refused because every
functional notation widens the character set a config value may contain for a benefit hex
already covers. A font stack is split, each family matched against `[A-Za-z0-9 -]`, and
re-quoted by us — nothing the endpoint sent survives verbatim. A URL has its scheme checked,
per `security-review`. A bad field is dropped; it never fails the whole payload, and it never
fails the panel.

`src/lib/branding/tokens.ts` writes the **same custom properties** as the override surface
below. There is one theming mechanism, not two.

Which token comes from config and which is derived is the decision worth knowing:

| | |
|---|---|
| `--app-primary`, `--app-ring` | from config, verbatim; one value in both themes |
| `--radius-mark/control/panel/surface`, `--app-font` | from config, **by role** |
| `--app-primary-subtle`, `--app-primary-strong` | **derived** from the primary, per theme |
| `--app-on-primary` | **derived** from the primary: white or the near-black, whichever carries |
| `--app-primary-hover` | config's where it works, **derived or corrected** where it does not |

The last two rows are the runtime half of the stylesheet's hover-fill rule. A hover fill is read
through `--app-on-primary`, so the ink has to be settled before the hover can be: **one ink,
two fills, both on the same side of it.** Three things followed from that.

- **The ink is derived rather than pinned to white.** White is right for the base's indigo and
  wrong for a yellow brand at 1.3:1, and `--app-on-primary` is the token that exists to say so.
  The panel has two inks for a solid fill — white and the near-black — and takes the better,
  not the first that clears.
- **A missing `primaryHover` is derived, not left.** Both palette fields are optional, so a
  config that named a brand and stopped kept the base's `brand-600`: a teal button that turned
  **indigo** under the pointer. The derivation is the smallest shift, searched in *both*
  directions, that carries the ink at 4.5:1 and separates from the resting fill by **1.3434:1**
  — which is what `brand-500` and `brand-600` measure against each other, so a derived hover
  reproduces the step the panel already ships. Both directions matter rather than one: for a
  yellow brand the lighter side reaches the separation only at pure white.
- **A configured hover is measured, and kept where it works.** The endpoint asked for a
  colour; this replaces only one the panel cannot honour.

**What is not corrected is the brand colour itself**, and that is a decision. A fill whose
luminance sits between about 0.18 and 0.21 fails 4.5:1 under both inks, bottoming out at
**4.35:1** — `#797979` is the worst of them. Moving `primary` would hand the fork back a colour
it did not ask for, so the panel takes the better ink, leaves the brand alone, and the hover is
still corrected because it is a value the config need never have sent.

The radius keys are the four **roles**, and that is a correction rather than a naming
preference: they were `lg`, `xl` and `2xl` until the t-shirt scale was replaced and set
`--radius-*: initial`, after which the config wrote three custom properties no utility
resolves — a fork re-branding its corners got the base's back, silently. A radius the config
sets is now held against `globals.css`'s own declarations by a test, so the next scale change
cannot break the config half without saying so.

A subtle fill is not one value in both themes. Accepting it from config looked harmless and
was not: the injected block is emitted after `globals.css`, `:root` and `.dark` have equal
specificity, so source order decided — and a light green sent for the light theme landed in
the dark panel too. Deriving it with `color-mix` in each theme means the config never has to
know that themes exist.

Verified end to end against a stand-in endpoint: name, palette, radii and font applied with
no flash, while a `javascript:` logo URL and a `data:text/html` favicon in the same payload
were dropped and the bundled mark used instead. `tests/lib/branding.test.ts` runs the same
cases on every `npm test`, and asserts the **output alphabet** as well as the known-bad
inputs, so a payload nobody thought of still cannot introduce a character that escapes a
declaration.

## Typefaces

Two faces, chosen by locale, both **vendored and served from our own origin**:

| Locale | Face | Source |
|---|---|---|
| `en` | Outfit | `src/app/fonts/outfit-latin.woff2` and `outfit-latin-ext.woff2`, committed |
| `fa` | **Vazirmatn** | `src/app/fonts/vazirmatn-variable.woff2`, committed |

No CDN, no runtime fetch. The panel renders identically on a machine with no internet, and
nothing leaks to a third party about who is using it. Vazirmatn ships as one 109 KB variable
file covering 100–900 rather than nine static weights; its OFL licence sits beside it.

This is per-locale rather than one stack because **Outfit has no Persian glyphs**. A Persian
panel left on Outfit does not error — it silently falls back to whatever the OS happens to
have, which is a different typeface on every machine.

Two mechanics worth knowing before touching this:

- The font variables go on `<html>`, not `<body>`. Custom properties inherit downward only,
  so `:root { --app-font: var(--font-persian) }` cannot see a variable declared on the body.
- `var()` on an undefined property **with no fallback invalidates the whole declaration**
  rather than falling through to the next family. That is why the first attempt silently
  produced the browser's default stack instead of the intended one.

### Sizes are rem, and the reader's setting reaches them

Every `--text-*` token is `rem × --app-type-density`, never px. A reader who sets a larger
default font size in their browser moves the root and nothing else, and while the panel's own
`theme-*` and `title-*` steps were px, **99% of `/catalog/Badge` stayed the same size at a
200% root**. The conversion moved no pixel at 16px; it only let the setting through.

The breakpoints are rem for the same reason (`responsive` has the argument), and chart text
goes through `readableChartText` in `src/lib/charts/text.ts`, because ApexCharts writes its
own labels in px and cannot be handed a rem.

The gate is an identity rather than a threshold: in `e2e/route-reflow.spec.ts`, every route at
1280 with a 32px default must be its 640 layout with every text element exactly twice the
size. A px size anywhere, whether a token, an arbitrary value or a library's attribute, fails it.

### Nothing is under 12px, and that is the owner's number

**The floor is `--app-text-floor: 0.75rem`**, decided by the owner on 2026-09-27, and it is
in THE OVERRIDE SURFACE beside the density it overrules. Every `--text-*` token is
`max(var(--app-text-floor), calc(<step> × --app-type-density))`, and every line-height is
floored at 1.25 times it, so a line is never shorter than the text it holds.

- **The density scales everything above the floor and nothing below it.** At the shipped
  0.85 two steps were under 12px — `xs` at 10.2px and `theme-sm` at 11.9px — and both land
  on 12px, which is where `xs` and `sm` meet at that density. Weight and colour carry the
  difference size no longer does. A fork turning the density further down flattens the
  small end of the scale rather than shrinking it.
- **Chart text has the same floor**, as `CHART_TEXT_FLOOR_PX` in `src/lib/charts/text.ts`.
  Apex draws a y axis at 11px, and a y axis is not the one piece of text on a screen
  allowed under the panel's minimum.
- **An arbitrary size is already refused** in a component by `no-literals`; the one that
  had been sitting in `globals.css`, Apex's tooltip title at `!text-[10px]`, is a token now.

`tests/design-system/text-floor.test.ts` resolves every token at the shipped density and at
densities the panel does not ship, rather than checking the spelling of one declaration.

## The override surface

One block in `globals.css`, marked `THE OVERRIDE SURFACE`, is what a fork edits to re-brand:
the `--color-brand-*` scale, `--app-primary` if the brand needs a step other than 500/600,
`--radius-*` for the corner language, and `--font-*` for the typeface.

Verified by injecting a five-declaration teal override at runtime: buttons, active navigation
and every corner changed, and nothing else was touched. **If re-branding ever requires editing
a component, that component has a hardcoded value — fix the component, not the block.**

That rule caught a real one. The navigation utilities in `globals.css`
(`menu-item-active`, `menu-dropdown-item-active` and their icon and badge variants) applied
`bg-brand-50 text-brand-500` — the raw scale, not the semantic tier. Everything else turned
green under a runtime rebrand and the active sidebar item stayed indigo. Nothing outside
`@theme` references `--color-brand-*` any more.

## The corner language

**Four roles, and a component names the role rather than a size.** The scale below is the
whole vocabulary; `--radius-*: initial` in `@theme static` removes Tailwind's own, so
`rounded-md`, `rounded-lg`, `rounded-2xl` and the bare `rounded` are not merely discouraged —
they emit no CSS at all.

| token | value | for |
|---|---|---|
| `rounded-mark` | 2px | an inline mark **inside a line of text**: `Kbd`, a code span, a diff highlight, a meter |
| `rounded-control` | 6px | anything a person operates **and anything control-sized beside it**: button, field box, menu item, nav row, tab, chip, badge, avatar, step marker, the halo behind an icon |
| `rounded-panel` | 8px | a box that holds controls: alert, toast, toolbar, pagination bar, window |
| `rounded-surface` | 12px | a card, a dialog, a portalled panel, a page-level box |
| `rounded-full` | — | **only where round is the shape's identity**, and only with a reason |

`rounded-none` is off the scale unconditionally — it is the absence of a corner. Everything
else fails `scripts/check-radius.mjs`, which reads class strings, `@apply` directives and every
`border-radius` declaration in CSS — `globals.css` included, because two of the three defects
that produced this scale lived there.

### `rounded-full` is an exemption, and an exemption nobody audits is a second language

It began as one line — *"a circle or a capsule by intent"* — and it covered **6,071 of the
panel's 17,488 corners**. Classified, **1,568 of those were buttons**: the header drew four
circles beside the `rounded-control` buttons `AppHeader` writes itself, so one row was speaking
two languages and the owner could see it from across the screen.

The test is what the round shape **means**, not how round it looks:

| round is the identity | round was only the default |
|---|---|
| radio · switch · slider thumb · scrollbar thumb | an icon button — bell, help, theme, locale, modal close, carousel arrow |
| a rail or bar whose fill meets its ends | a step marker, and the halo behind an icon |
| a dot, whose whole content is its roundness | an avatar, a chip, a badge, a tag |

Everything in the right-hand column takes a role, and in practice that role is `control` —
including the avatar, which is round by convention rather than by necessity, and the chip, which
is the size of the button it sits beside. **A `Badge` and a `Button` at two different corners is
exactly the defect this scale exists to prevent.** The left-hand column
is enumerated in `check-radius.mjs` as `PILLS`, file by file with a sentence each, and an entry
nothing uses fails the build — the rule `a11y-suppressions` has always had, and it found one on
its first run.

The single exception on something a person operates is `ToggleGroup`'s `pill` variant, because
there the shape is the **caller's declaration**: a variant named `pill` is somebody asking for a
capsule by name, not a default nobody chose.

**Why roles rather than sizes.** `rounded-lg` on a button, on a nav row and on a small panel
is three intents wearing one name, and a fork that wants softer controls with the same cards
cannot express it. A role can, and the promise the override surface makes — *change four
values, change every corner* — is only true when every corner is one of them. Measured: it is,
and the proof is running the census with the four values moved a step and finding nothing left
behind. That measurement is what found ApexCharts' axis tooltip, whose hardcoded 2px was
invisible for as long as it happened to equal `--radius-mark`.

**The concentric rule.** A row sitting flush inside a surface's padding wants
`surface radius − padding`. `control` inside `surface` is `12 − 6 = 6`, exact, and it is
checked in a browser on an *opened* menu rather than derived — the pair lives inside a surface
nothing on a loaded page ever renders. Move `control` and `surface` together or the rows stop
looking like they belong to the panel.

Three things about it that have each been got wrong once:

- **It only governs a row that *meets* the padding.** A box with ground on every side floats
  the way a button floats in a card and owes the card's corner nothing. `NotificationCentre`
  draws 6px rows inside a 12px panel at `p-3` and is correct; reading the rule as arithmetic
  rather than as a statement about flush edges says it should be square.
- **A negative inset is an inset of zero.** `Card`'s media strip is `first:-mt-4 last:-mb-4`,
  so it is flush at `12 − 0 = 12` — the same corner as the card, which looks like a coincidence
  and is the rule.
- **It points outwards too.** A ring drawn at offset *n* around a box of radius *r* is
  concentric at `r + n`. That is `TourProvider`'s spotlight, which cannot name a role at all:
  it is drawn *on* whatever a screen registered as an anchor, so it reads the target's computed
  `borderTopLeftRadius` and adds its own offset. A fixed role there is 6px across a 12px card
  and no scanner can see it, because `rounded-control` is legal everywhere.

**And a state box is never the outermost box.** `EmptyState`, `ErrorState` and `DropZone` are
`panel`, not `surface`: each stands inside a card, a section, a popover or the notification
panel. The general form has now cost four fixes — a bordered box with padding that holds
content is an `Alert`, and `Alert` is a `panel`, whether the call site guessed `control`
(the five roles) or `surface` (these three).

**A corner is also a merge hazard.** tailwind-merge knows Tailwind's scale and nothing else,
so `cn("rounded-control", "rounded-surface")` returned *both* until `cn.ts` registered the
roles and all eight side variants. This is `text-theme-sm` again; `class-merge.test.ts` holds
it now.

## Contrast is measured, not eyed

Every text step clears WCAG AA against `--color-surface` in **both** themes. Measured:

| | light | dark |
|---|---|---|
| `foreground` | 14.7 | 13.1 |
| `foreground-muted` | 7.7 | 10.8 |
| `foreground-subtle` | 5.0 | 6.2 |
| `on-primary` on `primary` | 4.8 | 4.8 |
| `on-primary` on `primary-hover` | 6.5 | 6.5 |
| `ring` on `surface` | 4.8 | 5.6 |

The third text step was originally `gray-400` and measured **2.58** — below even the
large-text threshold. A colour that looks like a plausible third step is not one until it has
been measured.

Dark `foreground` was recorded here as **15.9** until the table was run instead of quoting
it. 15.9 is pure white on the dark surface; the token is `rgb(255 255 255 / 0.9)`, and
compositing that 0.9 before measuring gives **13.1**. Still far above AA — but a number
written down by hand had been wrong for four issues, which is the argument for
`tests/design-system/tokens.test.ts` in one line. **These figures are now generated**, in
`tests/design-system/__snapshots__/palette.txt`, against both `surface` and `background`.

### A state is a colour somebody reads text on

The second row of that table is there because it was missing, and dark's hover fill read
**2.9:1** under white for as long as the table had existed. Two rules follow from it,
and the second is the one that generalises.

**A hover fill is decided by the ink, not by the ground.** Dark's other accent tokens move
*up* the ramp — `-strong` and `ring` are both `brand-400` — because they are read against a
near-black surface. A hover fill is read *through* `--app-on-primary`, which is white in both
themes, and white clears AA on `brand-500` and on nothing lighter. So dark's hover moves down
the ramp exactly as light's does. A component names one ink and two fills in a single class
string, so **both fills have to sit on the same side of that ink**; a fill that crosses it
needs a second ink token and a colour flip under the pointer, which is API surface and a
flinch, for one hover.

**And a state is measured at the call site, not in this table.** The tier can state
`on-primary` on `primary-hover`; it cannot state which components pair them, and that is
where the defect lived. `tests/design-system/ink-on-fill.test.ts` reads `text-*` and `bg-*`
out of one line — including `@apply`, so `globals.css` is in scope — and measures each pair
**within its own variant**, so a `hover:` fill is held against the ink in force during hover.
152 pairs, 56 of them in a state other than rest. No browser can do this: axe walks a page as
loaded and the visual suite photographs a resting frame.

The ring row is the same criterion one state over, and it carries a number the table cannot
show: **`--color-ring` and `--color-primary` are the same colour**, 1.0:1. Every
primary-filled focusable in the panel carries `outline-offset-2`, and that 2px of ground is
the only reason a focus ring on a primary button is visible. There is no *active* row because
nothing here declares a pressed fill — a pressed primary button is still wearing its hover
colour.

## The palette of record

Currently TailAdmin's indigo `--color-brand-500: #465fff`, inherited from the template and
**deliberately not yet replaced** — a Quarkino palette is an open decision. Until it lands:

- Do not introduce a second accent to "work around" the indigo.
- Do not hardcode the Quarkino magenta (`#e12179`) anywhere; it lives in the logo asset only.

When the palette is chosen, it changes values in `globals.css` and nothing else. If changing
it requires touching a component, that component has a hardcoded value — fix the component.

## Tailwind v4 gotcha

v4 ships its greys as oklch, so the resolved sRGB values are **not** the v3 hexes you
remember — `gray-500` is `#6a7282`, not `#6b7280`. Typing a remembered v3 value shifts every
light screen by a hair. Read the value from the token layer; never from memory.

## Layering

The z-index scale is part of this token layer, but it is specified in `window-manager`
because that is where the constraints come from — windows need a *band* rather than a value,
since they stack among themselves. No component carries a numeric z-index; everything that
stacks renders into one shared portal root.

## Enforcement

Two tests keep this honest (the runner is in `testing`):

- **no-literals** — `tests/design-system/no-literals.test.ts` fails on a hex, a colour
  function, an arbitrary value (`text-[10px]`, `bg-[#fff]`) or an arbitrary opacity
  (`bg-white/[0.03]`) under `src/components/`, `src/layout/` and `src/catalog/`.
- **token snapshot** — `tests/design-system/tokens.test.ts` resolves the semantic tier in
  both themes, records it, and measures every text step. Changing a colour is now a diff in
  `__snapshots__/palette.txt` that shows the new value *and* what it does to contrast.

It found 54 literals on its first run, including a `#F04438` painted into the alert's error
glyph — the one of four icons that ignored its variant — and eight copies of Google's brand
palette pasted into two sign-in forms.

### What counts as a literal, and what does not

The rule turns on one distinction: **brackets in a variant are a selector, brackets in a
utility are a value.** `data-[state=open]:bg-surface` is a selector and always fine;
`max-w-[250px]` is a value and is not. The check reads the character after the closing
bracket rather than keeping a list of variant names, which would be out of date by the next
minor release.

Three bracket contents are not literals either, because they point *outside* the design
system rather than around it: `[inherit]`, `[var(--radix-…)]` — a value only the library
knows at runtime — and `[env(safe-area-inset-bottom)]`, which is the device telling us where
its rounded corner is.

Everything else has three answers, in order:

1. **A step on the scale.** `250px` is `max-w-62.5`; `84px` is `ps-21`; `22px` of travel is
   `translate-x-5.5`. Tailwind v4 takes fractional steps, so far more values are on the scale
   than they look.
2. **A token**, when the value is a design decision. `backdrop-blur-[32px]` in two files
   became `--blur-scrim`, which is now one decision in one place rather than two copies that
   have to be found by hand.
3. **An `@utility`**, when the value is a design decision Tailwind has no namespace for.
   Border widths are the case that forced this: the scale is whole pixels and the control
   outline is deliberately 1.25. `border-control`, `border-indicator`, `max-h-sheet` and
   `max-w-sheet` live at the bottom of `globals.css` for that reason.

### The escape hatch

For a value that is genuinely outside the system, one comment opts a line out:

```tsx
// design-system-escape: a min() of our cap and a height Radix measures at
// runtime; no token can hold a value only the popper knows.
"max-h-[min(22rem,var(--radix-popover-content-available-height))]",
```

It covers the line it sits on and **the next line that carries code**, so the reason may wrap
across as many comment lines as it needs.

Three things keep it from becoming the way around the rule. The reason is mandatory — an
escape with nothing after the marker is reported, not honoured, because an escape with no
argument behind it is a literal with extra steps. The escape is per-line, never per-file. And
a separate test fails if the repo ever holds more than five, on the grounds that a dozen
escapes means the token layer is missing something and nobody noticed — which is the exact
failure the gate exists to make visible.

There is **one** escape in the repo today.

A third-party brand mark is the other legitimate answer, and it is not an escape: Google's
four colours live in `public/images/brand/google.svg`, because a mark that is not ours to re-theme is an
asset, not a component.

## Related

- Applying tokens on a screen: `ui`. Choosing chart colours: `dataviz`.
- Component variant mechanics: `component-standards`.
