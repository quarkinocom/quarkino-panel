---
name: component-catalog
description: The catalogue every component must appear in — its state matrix, the usage documentation it carries, and the machine-readable index that lets an agent discover what already exists. Use when building any component, and before building one that might already be there.
---

# Component Catalogue

A panel with sixty components is only reusable if someone can find out what it has. Without a
catalogue, screens rebuild things that already exist, and nobody can tell whether a
component handles the state they need without reading its source.

## The rule

> **A component is not done until it appears in the catalogue, in every state it supports.**

`definition-of-done` and `qa-qc` both already require this. This skill is what they mean by it.

## Catalogue is not demo

Two things in this repo look similar and are not:

| | `src/demo/` | the catalogue |
|---|---|---|
| What it is | Inherited TailAdmin showcase pages | The base's own component reference |
| Shape | Product-shaped screens with fake data | Components in isolation, every state |
| Lifetime | A fork deletes it | A fork ships it |
| Purpose | Made the template look complete | Prevents rebuilding what exists |

Never merge them. `src/demo/` is throwaway; the catalogue is a permanent part of the base and
part of what a fork inherits, because a fork's team needs to see the inventory too.

## What an entry declares

An entry is **data**, not a hand-built page. It declares the component, its variants, and the
states to render; the catalogue renders the matrix from that declaration. Hand-building a grid
per entry means every entry covers a different set of states, which defeats the point.

An entry declares, at minimum:

- **name** and the import path a consumer would write
- **variants** — every value of every variant prop
- **states** — from the matrix below, only those the component genuinely has
- **overlay**, where a state lives inside something the cell only opens on demand — which
  gesture reaches it, and which states are behind it
- **props contract** — each prop, its type, whether required, its default
- **usage** — what it is for, **when not to use it**, and a copy-pasteable example
- **related** — the components someone comparing options should also look at

The "when not to use it" field is the one that prevents duplication. A component nobody knows
the limits of gets forked the first time someone hits one.

## The state matrix

Render every state the component actually has. Absence must be a decision, not an oversight.

**Any component that renders data** — default, loading, empty, error, and, where it batches,
partial. Empty and zero are different states and must be shown side by side, because
conflating them makes a working system look broken.

**Any interactive component** — default, hover, focus-visible, active, disabled, read-only.

**Any form control** — additionally: filled, invalid with a message, required, and with a
long value that tests overflow.

**Any container** — additionally: empty, minimal content, and content long enough to overflow
or wrap. Long content is where layout bugs live.

**Every component** — every variant × every size it declares.

## The eight combinations

Every entry renders in **light and dark × RTL and LTR × Persian and English**. The catalogue
exposes all three as global toggles, so checking a component across all eight is a few clicks
rather than a rebuild.

This is not optional polish. The base is direction-agnostic by design (`a11y-rtl`), ships in
two locales (`i18n`), and both themes are first-class (`design-system`). A component that has
only been looked at in one combination has been looked at in one eighth of its surface.

## Discoverability

The catalogue must stay navigable as the inventory grows past sixty:

- Searchable by component name and by what it does — someone looking for "a way to pick one of
  several options" should find Select, Combobox and RadioGroup.
- Grouped by kind, not alphabetically.
- Each entry links to the skills that govern it.

## The machine-readable index

The catalogue emits a structured index alongside the rendered pages. This is what phase 6's
MCP surface reads, so **agreeing the shape here matters** — changing it later means changing
both.

The index is a JSON array; each entry carries:

```
name          string    the component's exported name
importPath    string    what a consumer writes
kind          string    primitive | composed | layout
summary       string    one sentence: what it is for
whenNotToUse  string    the boundary that prevents duplication
keywords      string[]  how someone who does not know the name would search
variants      object    prop name -> the values it accepts
states        string[]  the states this component actually has
overlay       object?   { open, query?, states } — the states behind a trigger, and the
                        gesture that reaches them
undemonstrated object?  state -> why its cell cannot show it
props         array     { name, type, required, default, description }
example       string    a copy-pasteable snippet
skills        string[]  the skills governing it
related       string[]  what to compare it against
sourcePath    string    where it lives
```

The array is wrapped, so staleness and format changes are answerable without reading an
entry:

```
{ formatVersion: 1, generatedAt: "<ISO>", entries: [ … ] }
```

`keywords` is not optional: search matches on it, and the person most
likely to rebuild something is the one who does not know what it is called. `formatVersion`
exists so phase 6 can refuse an index it does not understand instead of guessing.

Two properties this must have:

1. **Generated, never hand-maintained.** It is derived from the same declarations that render
   the catalogue, so it cannot drift from what is actually there.
2. **Staleness is detectable.** `generatedAt` lets a consumer say "this index is from an old
   build" instead of confidently answering with a stale inventory.

Adding a component makes it discoverable with no separate registration step. If a component
needs registering in two places, the second one will be forgotten.

## Where it lives — as built

`/catalog` and `/catalog/[name]`, in the `(catalog)` route group, with its own section in the
sidebar fed from `src/config/navigation.tsx`. Inside the base, not under `src/demo/`, and not
a separate tool: a catalogue you have to start a second process to see is a catalogue nobody
looks at.

| | |
|---|---|
| `src/catalog/types.ts` | the entry shape and the index format |
| `src/catalog/meta.ts` | every entry, as **pure data** — no React, no path aliases |
| `src/catalog/render.tsx` | the JSX half: one renderer per component |
| `src/catalog/fixtures.ts` | sample content, deliberately untranslated |
| `scripts/catalog.mjs` | emits `public/catalog.json`; `--check` guards it |

The split between `meta.ts` and `render.tsx` is what makes the index generated rather than
maintained: `scripts/catalog.mjs` imports the data half directly through Node's type
stripping, so the page and the index read one declaration and cannot disagree.

`npm run lint` runs `scripts/catalog.mjs --check`, which fails when

- a file in `src/components/ui/` has no entry (the rule at the top of this skill, enforced);
- `public/catalog.json` is stale or was edited by hand;
- an entry has no states, no keywords, no governing skill, or a `related` pointing nowhere;
- `whenNotToUse` merely restates `summary`;
- **a declared variant its cell never reads**. The matrix renders one grid per
  combination, so a cell that ignores `variant` draws the identical grid under every
  heading — which is how `Combobox` came to document a `range` mode the component has
  never had, while `multiple`, which it does have, appeared nowhere. Two identical grids
  match their own screenshot baseline, and the state gate only ever measures the first
  combination, so nothing else could see it.

  Held at lint time rather than in the browser on purpose: two combinations may
  legitimately render alike — `NumberValue` with `compact: auto` and `compact: never` are
  the same text for a small number — so comparing rendered combinations would report
  components that work. Whether the cell reads the axis at all admits no such argument.
- **a malformed `overlay`**: a gesture nothing can perform, a state behind the trigger
  the entry never declares, `default` behind the trigger, or a state that is both opened and
  recorded as `undemonstrated` — which is a contradiction, because a surface the gate opens
  is a surface the gate can see.

### The lists that have to be written twice

`CatalogState` is a TypeScript union and `CATALOG_STATES` in
`scripts/catalog-rules.mjs` is a JavaScript array, and they are the same list. The second
exists because a union is erased before a scanner can read it, and that constraint is real.
**Keeping the two in step by hand was the part that was not**, and it went wrong while
`confirmed` was being added: the state reached the type and not the array, and the symptom
was a legitimate `undemonstrated` exemption rejected as a typo. Loud, but accidentally so —
it depended on an entry excusing the new state immediately. Declare it and never excuse it
and nothing fails at all, while the scanner quietly checks a smaller set than the type
allows.

`tests/gates/state-union-parity.test.ts` holds them together, in both directions, over the
four pairs: `CatalogState`/`CATALOG_STATES`, `FormControlState`/`FORM_CONTROL_STATES`,
`CatalogOverlay["open"]`/`OVERLAY_GESTURES`, and the live-only set. A test rather than a
scanner, because a test is the thing here that can read both files — the union comes out of
`types.ts` as **source text**, the technique `check-messages.mjs` uses for a key it cannot
execute.

Two things it refuses, and the refusals are the useful half:

| | |
|---|---|
| deriving the union from the array | `export type CatalogState = (typeof CATALOG_STATES)[number]` deletes the duplication and does not work: `CATALOG_STATES` is in a `.mjs` with no `as const`, so TypeScript infers `string[]` and the union collapses to `string` — every typo in every entry would then typecheck. A `.d.mts` tuple to fix that is a third copy of the same list. |
| one `.ts` module both sides import | `catalog-rules.mjs` is imported by `catalog-mcp.mjs`, which `.mcp.json` launches as plain `node`, with no type stripping. A `.ts` import there is an MCP server that does not start. |

**Fold where the module system allows it, gate where it does not** — the order
`NOT_A_PRIMITIVE` was decided in. The live-only set was declared *three* times, not two:
`catalog-rules.mjs`, `e2e/state-demonstration.ts`, and `CatalogEntryView.tsx`, which is what
actually draws the *try it* label. The last two now import `src/catalog/states.ts`; the first
cannot, and is gated instead.

### What a gate owes a variant combination

The matrix is not one grid. An entry renders the cross-product of its `variants`, one grid
per combination: **325 grids across 91 entries**, thirty of the entries with more than two,
`Progress` with thirty-six. Every gate that looked at a catalogue page looked at **one** of
them, and the two browser gates picked opposite ends of the list — `catalogue.spec.ts` took
`.first()`, `visual.spec.ts` took `.last()`. Between them, 130 combinations were reached and
**193 had not been rendered by anything since the day they were declared**. That
cost: two identical grids under two headings, each matching its own baseline perfectly.

The decision, and it differs per gate because their costs differ:

| gate | combinations | what settles it |
|---|---|---|
| `e2e/catalogue.spec.ts` | **all 325** | its cost is the page load, and every grid is already in the page it loads. The cap was a selector, not a budget — measuring all of them in one `page.evaluate` is *fewer* round trips than measuring one grid was. |
| `e2e/visual.spec.ts`, computed styles | **all 325** | text. Breadth is free to read, and a line naming the combination is the readable half `testing` asks for. |
| `e2e/visual.spec.ts`, screenshots | **one per entry** | 325 × 5 is 1,625 images. A pixel baseline's cost is the approval, not the run, and a suite nobody reads detects nothing. |
| `npm run lint` (`checkVariantsRendered`) | **the declaration** | whether the cell reads the axis at all, which needs no browser. |

**A silent cap is the answer that is not allowed.** Both browser gates print their coverage
on every run — how many combinations they checked and how many they did not — the way
`scripts/check-messages.mjs` prints its own. A gate that bounds its own coverage without
saying so reads as complete, and that is the failure this whole section is about.

**Each grid is judged on its own; nothing is compared across combinations.** Measured before
it was decided, over the whole catalogue: a rule of the form *"two combinations must not
render alike"* reports **169 combinations across 25 entries**, and the components it names
work — `Spinner` at `sm` and `md` is one span whose size is a class, `Badge`'s twenty-four
differ only in colour, `ScrollArea` with `type: auto` and `type: hover` are the same DOM with
no pointer in the room. Two rules were dropped on exactly this evidence; this is the third.

A record in `undemonstrated` is per **state**, and a state now has one cell per combination.
So: a record excuses the state in every grid, and a failure in any grid spends it. The
alternative makes a record simultaneously required and stale in the same run.

### Which elements a cell contributes

The visual gate's two halves only work as a pair: the picture says something moved, the text
says what. **For 21 of the 94 entries the text half was a zero-byte file**, and it had been
for as long as the gate existed. Those 21 hold **171 of the 340 variant combinations** —
`Progress` 36, `Avatar` and `Badge` 24 each, `Separator` 18 — so half the catalogue's
combinations were covered by one screenshot of one of them and nothing else. What
distinguishes `Badge`'s twenty-four is entirely colour and size, which is exactly what the
text half exists to record.

The cause was the selector: it asked for the elements a person *interacts with* — `button,
input, select, textarea, a` and three roles. A fine question about a form and the wrong one
about a `<span>`. **The answer is not a longer list of tags**, which only moves the hole; it
is a rule about what an element *is*. An element earns a line when it makes a decision the
token layer can move:

| clause | earns a line | why |
|---|---|---|
| **it paints** | a background that is not transparent, or a border with width *and* colour | where `--color-surface`, `--color-border` and every status tone land |
| **it rewrites the text** | `color`, `font-size` or `font-weight` differing from its parent's | `NumberValue` paints nothing at all; without this its file records the box around it and says nothing about the component |
| **it is a control** | the old selector, painting or not | a control is where `:disabled` and `:focus-visible` land, and keeping it unconditional means the migration's diff is additions only — which is a diff somebody can actually read |
| **it is the cell's own root** | always | so a cell can never be empty. `Spinner` is why the clause is load-bearing rather than belt-and-braces: one element that paints nothing and inherits everything |

What is deliberately not recorded is the element that only positions its children: every
value on it is its parent's, so its line can only repeat what the parent's line already said.
That is **43 % of the elements in the catalogue's cells**, and it is the difference between
"record what decides something" and "record everything".

**The preview frame is not part of the cell.** `PreviewFrame` draws the same bordered box and
caption in every cell of every entry, so the walk starts inside it — including it added one
identical line per cell, about three thousand of them, naming the catalogue rather than any
component. For `NumberValue` that line was the *only* thing the rule would otherwise have
found, which is how a rule passes a criterion and fails its purpose.

Measured over all 94 entries before choosing, because both candidates the issue named fail on
their own — the cell's root alone gives `Progress` 252 lines of the same transparent wrapper
and never reaches the bar, and naming the presentational roles (`progressbar`, `meter`,
`slider`, `status`, `separator`) leaves **76** entries at zero:

| rule | lines | entries left empty |
|---|---|---|
| controls only (before) | 1,270 | **21** |
| the cell's root only | 1,484 | 0, and `Progress` learns nothing |
| presentational roles only | 569 | **76** |
| paints only | 2,449 | 5 |
| rewrites text only | 3,437 | 3 |
| **this rule** | **5,911** | **0** |
| every element | 14,049 | 0 |

**And it is asserted, not just fixed.** An empty expectation matches an empty result forever,
so twenty-one entries reported a pass on a component the gate had not looked at. A snapshot
that comes out empty now fails the run. There is no escape hatch and none is needed: the root
clause makes an empty file impossible for a cell that renders anything at all, so the only
ways left to fail are an entry whose every cell renders nothing and a rule that stopped
reaching. Both deserve a red build. This is why the "or record the entry as having none
with a written reason" was not implemented — the branch is unreachable by construction, and
an `undemonstrated`-shaped record nobody can ever legitimately write is a hole waiting for
somebody to widen it.

**Non-empty is not the same as stable, and the second half is the harder one.** The rule
guarantees a cell contributes *something*; it does not guarantee that something is the same on
the next render — and a plausible line baked into a 24,000-line baseline is worse than the
zero-byte file it replaced, because a zero-byte file is visibly wrong and a plausible line is
not. Two were found within a day of the rule existing, neither reproducible on demand:
`LogTail`'s drop counter, which only exists while `dropped > 0` and took four messages to get
there, so it was in three committed baselines of four; and Radix's slider, which renders a
`BubbleInput` on its first client render and removes it on the next because its `thumb` state
is null until a ref callback resolves. So the text half now does what `toHaveScreenshot` does
for pixels — **read until two consecutive reads agree**, ten tries, then fail naming the entry.
The first was fixed at its source instead: a cell named `overflow` that has not overflowed for
its first second and a half is wrong for a reader as well as for a gate.

The cost is stated rather than discovered later: the committed text baseline goes from
**661 KB to 3.0 MB**, 5,176 lines to 24,171, beside 18 MB of images it already carries.
`Progress` is the largest single file at 1,380 lines — 252 cells of 36 combinations × 7
states, which is the component's real matrix and not the rule being loose.

What it still does not record is anything geometric. `Spinner`'s three sizes are one class on
one span, and this file's properties are colour, type, padding and radius — so its three
combinations produce three identical lines. That is the screenshot's half of the pair, and
widening the *property* set is the mirror of the mistake above: it would produce the diff
nobody reads.

### What a live matrix cannot do

`disabled`, `loading`, `invalid`, `empty` and `error` are props, so a cell can be put in them.
`hover`, `focus-visible` and `active` belong to the pointer and the keyboard — those cells
render the real control and say *try it*. Faking them with a forced class would show a
picture of a state rather than the state.

### What a live matrix will not do — the surfaces it leaves shut

A third of the states found undemonstrated were one shape: real, correctly set, and
inside a menu, panel, dialog or window nothing opened. `/catalog/Popover` drew the same
"Open" button under four headings. Four answers were weighed and the reasons are worth
keeping, because the obvious one is wrong:

| | |
|---|---|
| **Open it on the page**, with `defaultOpen` | **No.** It turns the component into something else. An open `Modal` puts `aria-hidden="true"` on the application root and `overflow: hidden` on `<body>` — three of them in one grid is three focus traps over a page the reader has been told is not there. And Radix positions with `position: fixed`, so an open panel is not in the cell's flow at all: it lands on its neighbours and flips side according to where the page is scrolled, which makes a screenshot baseline a function of scroll position. |
| **Render the panel inline**, as a still | **No.** It stops showing the component. The width cap, the `max-h-(--radix-*-available-height)` ceiling, the collision padding, the focus return and the Escape are most of what these entries *are*, and all of them belong to the positioner a still leaves out. Same objection as a forced `:hover` class. |
| **Stop declaring the state** | **No**, for all thirteen. Every one is a real state of a surface the base owns, and a reader who cannot find out whether `Combobox` has an empty listbox is the reader who builds a second one. |
| **Label it** | **Yes** — and only half an answer. One case was a `Modal` whose `long` cell was a 188px dialog that could not show the defect it was named after, and no label would have caught it. |

So the other half: **the gate opens it.** The entry declares `overlay: { open, states }` — and
`query` where the states are about a *search* rather than about the panel, which is
`CommandPalette` and nothing else. `CatalogEntryView.tsx` hints *open it* on exactly those cells;
`e2e/catalogue.spec.ts` performs the gesture, measures the surface wherever it portalled to,
folds it into the cell's own shape and applies the same all-pairs rule. One declaration, so
the page and the gate cannot describe different sets.

`default` is never listed. It is the baseline the `long` and `overflow` rules measure
against, and a baseline with a panel folded into it makes both of them true by accident for
every cell that is *not* opened.

### The eight combinations, as delivered

Theme and locale are already app-wide controls in the header, and duplicating them in the
catalogue would give the reader two switches for one setting. The catalogue adds the one the
app does not have: a **direction override on the preview frames only**. Direction is derived
from locale everywhere else (`a11y-rtl` is firm that it is never a per-component prop), which
would otherwise make checking a component right-to-left mean switching language and losing the
labels you were reading.

## Review checklist

- Does the entry render every state the component has, including empty *and* zero?
- Have all eight theme/direction/locale combinations been looked at?
- Does "when not to use it" say something real, or restate the summary?
- Is the example copy-pasteable — does it actually compile as written?
- Is the entry declared as data, or hand-built as a page?
- Does the emitted index include it without anyone adding it by hand?

## The MCP surface — as built

The index is exposed over MCP so an agent can ask "does this already exist?" before building
it. `scripts/catalog-mcp.mjs`, declared in `.mcp.json` as `catalog`:

| tool | answers |
|---|---|
| `catalog_search` | *Does a component for X exist?* — names, keywords, summaries and boundaries |
| `catalog_get` | the full contract for one: variants, states, every prop, a pasteable example |
| `catalog_list` | the whole inventory, grouped by kind |
| `catalog_status` | when the index was generated, and whether anything on disk is missing from it |
| `panel_rules` | a skill's own sections by topic, served from `.claude/skills` — never restated |
| `panel_recipe` | a whole screen's composition, from `scripts/panel-recipes.json`; a test fails on a component the catalogue does not have |

Four things about it are deliberate and should survive a rewrite:

- **It reads `public/catalog.json`, never a list of its own.** Adding a component makes it
  discoverable with no second registration — the property at the top of this section, now with
  a consumer that depends on it.
- **No dependencies, nothing fetched at launch.** The other two servers are `npx -y …@latest`.
  A surface that describes the repo should not need a download to succeed.
- **It refuses a `formatVersion` it does not implement.** That field was put here for exactly
  this; the alternative is guessing at fields and answering confidently from a shape it is
  misreading.
- **Staleness is checked from content, not from mtimes.** A component in `src/components/ui/`
  with no entry proves the index is behind, and says so on *every* answer. A timestamp rule
  would cry stale on every CI run, because a fresh clone stamps every file at checkout time.

Search is deliberately less generous than a substring match. The first version matched keywords
in both directions, so "spreadsheet macro recorder" returned four confident hits — which is this
surface's own failure mode pointed backwards, and worse than returning nothing. It now needs
either a name-or-exact-keyword hit or two words of the query landing.

## Before you build anything: ask the catalogue

Seven steps, in order. Each answers a different question, and skipping one is how a component
gets built twice — or reused for something it is not for.

1. **`catalog_status`, once per session.** Every other answer is worth what the index is worth,
   and this says whether anything on disk is missing from it.
2. **`catalog_search` with the need, not the name.** *"pick one date"*, not `DatePicker`: a name
   search only finds what you could already name. Two or three content words; drop the ones
   that carry no meaning.
3. **Search again from another angle.** What it *does*, what it *looks like*, what the operator
   would *call* it. One query is one vocabulary.
4. **`catalog_get` every plausible hit, and read `whenNotToUse` before `props`.** The boundary
   says whether this is your component; the props say how to use one you have already chosen.
5. **Follow `related`.** It is curated rather than computed, and the shortest way from a near
   miss to the right entry.
6. **`catalog_list`** when the question is the shape of the base and the need is not sharp yet.
7. **When the answer is nothing, say so, with the queries you tried** — in the issue or the
   pull request. The next session does not repeat the search, and the words that found
   nothing are the keywords the new entry should carry.

### Keywords, which is what makes step 2 work for the next person

`keywords` is how somebody who does not know the name searches, so write the words they would
type. **At least three single words besides the entry's own name** — `catalog.mjs --check`
fails an entry with fewer. A one-word query reaches an entry at full strength only through a
single-word keyword, and the name tier already finds the name. Phrases are welcome on
top: `drag and drop` is the right vocabulary even though it scores a tier lower.

## Related

- What a component must satisfy: `component-standards`, `definition-of-done`.
- The manual gate the catalogue supports: `qa-qc`.
- Why every entry needs all eight combinations: `design-system`, `a11y-rtl`, `i18n`.
