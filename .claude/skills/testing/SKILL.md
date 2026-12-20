---
name: testing
description: The test strategy for a base with no backend — what is unit, component, contract and E2E, and the tests that enforce the design system. Use when writing tests or deciding whether something is testable now.
---

# Testing

The backend is alpha. That is not a reason to defer testing — it is the reason most of
this panel is testable **today**, because almost none of it should depend on a live server.

## The layers

**Unit** — pure logic. Formatters, the list-query adapter, the error normaliser, field
parsers/serialisers, hooks. These are the highest-value tests in the repo because the
adapters are where two disagreeing backends get reconciled, and a mistake there is invisible
until production.

**Component** — render against fixtures, assert the five states (loading / empty / error /
success / partial), keyboard operation, and that `AppError.fields` lands on the right inputs.
A component test that only covers the success state has tested a third of the component.

**Contract** — two halves. Types are generated from each OpenAPI spec, so a breaking backend
change fails `typecheck`; treat a red typecheck after a regeneration as a contract failure, not
a chore. And `tests/contract/` drives the adapters from the specs themselves — every pagination
shape, every documented failure status — because a hand-listed suite keeps passing after a spec
moves on, describing the previous contract.

The load-bearing part is that the enumeration **classifies**: a parameter combination becomes a
dialect the adapter handles, or it becomes `unknown` and a test asserts there are none. A suite
that read a spec and asserted against the same spec would be unfalsifiable — it would pass
because its two halves agree. So the classifier is also tested on shapes neither spec contains
yet, the same way each scanner is run against known-bad source.

**E2E** — Playwright against **fixtures**, not a live backend (`npm run e2e`; `npm run e2e:ui`
to watch it, `npm run e2e:debug` to step through). Since then the fixture layer answers
`/api/auth/*` too, so signing in needs no server — only the last hop is swapped, and every
cookie decision runs the real code.

The flows are covered where this base assembles them. Sign-in, refresh and the protected-route
guard are real routes and are covered in full. A list → filter → page, an invalid form and the
command palette are covered against the catalogue, which renders the real components against
real fixtures inside the real shell. **A bulk action with a partial result and a
capability-gated screen need product screens, and this base has none by design** — a fork builds
one per product, and they belong with it.

The load-bearing part is the console assertion. A test fails if its page logged an error, a
React hydration warning or an uncaught exception, and the check is a fixture rather than a line
each test remembers. React minifies its errors in a production build, so the fixture translates
the codes: `#418` reads as *"hydration mismatch — the server and the browser rendered different
text"* rather than as a URL to go and look up. Proved by introducing a mismatch on purpose and
watching the suite go red.

**A Playwright fixture runs only for a test that names it**, which is the sentence this
paragraph was missing and that cost real time. Declare `consoleErrors` in the test's arguments —
`async ({ page, consoleErrors }) =>` — or the page's console is nobody's. Until then two specs
did, and the suite that pins a clock was not one of them: `page.clock` replaces `Date` in the
**browser** and the pages are server-rendered first, so that suite is the one where a component
reading the clock during render is *guaranteed* to disagree with its own HTML. Two catalogue
entries did, on every run, for as long as the file had existed. Declaring the fixture also
switches on the off-origin blocking in `watchPage`, which the visual suite had likewise never
had while its own comments assumed it did.

Signed-out flows and signed-in flows are separate projects, and the signed-in one starts from a
`storageState` written once by a setup project. A sign-in inside every test re-proves what
`auth.spec.ts` proves and turns one broken sign-in into every test failing rather than one.

## The runner

`npm test` is **`node --test`**. No framework, no config file, and it reads the same TypeScript
the app does.

```bash
npm test                      # everything: the unit run, then the DOM run
npm run test:unit             # pure logic, no DOM
npm run test:dom              # components and hooks, in jsdom
npm run test:coverage         # both halves, measured and held to a floor per directory — CI's test step
npm run mutation [module]     # how much the tests would notice; minutes, so never a gate
UPDATE_SNAPSHOTS=1 npm test   # after a deliberate palette change
npm run verify                # format + lint + typecheck + test, which is what CI runs
```

**The loader was chosen over a framework, with evidence.** Node's `--experimental-strip-types`
erases types but does not transform JSX, so component tests needed *something*. The measurement:
`tsx` as a loader (`--import tsx`) runs JSX, jsdom and React Testing Library under the existing
runner; all 386 unit tests passed unchanged at 2.8 s against 2.1 s; and the app's real provider
stack rendered in 66 ms. Vitest would have added a framework, a config file and a second runner
to do what a loader already does. It was not adopted.

Two things the loader changed for the better:

- **`@/` aliases now resolve.** `tsx` reads `tsconfig.json` paths, so the old constraint — *no
  aliases in anything a test imports* — is gone, and `src/lib/calendar.ts`,
  `src/lib/branding/validate.ts` and `src/catalog/meta.ts` no longer have to stay alias-free for
  the tests' sake. They still are; nothing needs changing, and nothing needs avoiding either.
- **Coverage needs no tool.** `--experimental-test-coverage` reports per file, and
  `scripts/coverage.mjs` runs both halves with it and merges them.

### Coverage, and what it cannot say

Three things about Node's numbers decide how they are read:

- **Lines are the wrong unit here.** A line no uncovered block touches counts as covered, so
  every comment is covered, and this repository argues in comments. Line coverage read 96%;
  the same run is about 90% of functions and 82% of branches. The gate uses those two.
- **A file no test loads is not in the report**, so a new untested module *raises* a
  directory's percentage. The table counts files loaded per directory and floors that too.
- **A floor, not a target.** `coverage-floors.json` sits a little under what was measured and
  nothing raises it. A directory it has not heard of fails, and so does an entry for one that
  is gone; `src/app`, `src/layout`, `src/demo` and `proxy.ts` are unmeasured with a reason,
  because Playwright exercises them and Node's coverage cannot see a browser.

**Coverage says a line ran, not that a test would notice it being wrong.** That is
`npm run mutation`: each pure-core module (`sanitize`, `format`, `calendar`, the two adapters,
the palette ranker) is changed one operator at a time, and every test file that reaches it —
through any chain of imports, not a hand-kept list — runs against each change. A change nothing
notices is a surviving mutant. The first run found a stored-XSS hole in the sanitiser's walk,
the calendar's whole grid untested, and the palette's tie-breaks passing only because the tests
handed items over already sorted. A survivor is either killed with a test or written down as
equivalent — a change that cannot alter behaviour, like a search that corrects its own guess.
It runs on a schedule and by hand in CI, never on a pull request: minutes, not seconds.

### The two environments, and why the extension decides

**`*.test.ts` runs without a DOM. `*.test.tsx` runs in jsdom.**

Not a folder rule, because a folder rule is one `mkdir` away from being silently wrong. The
extension is on the file that needs the environment, so a new directory cannot bypass it.

The split is not tidiness. `tests/html/sanitize.test.ts` asserts that `sanitizeHtml` returns
nothing on a server, *because Node has no `DOMParser`* — and the moment every test process had a
DOM, that test passed a real string and failed. A unit test of server behaviour must not run in a
browser. It found the bug in the harness within an hour of the harness existing.

`tests/support/dom.ts` is loaded with `--import`, never imported by a test. React Testing Library
reads `document` when its module is evaluated, and a test file's imports are hoisted above
anything it could run first — so bootstrapping from inside a test is too late by construction.

What that file provides, and why each one is there:

- `matchMedia`, absent from jsdom entirely. Every query is `false` by default, which is what a
  server renders as; `setMediaQuery` opts one test into the other branch.
- `ResizeObserver` and `IntersectionObserver` as **stubs that never fire**. jsdom lays nothing
  out, so every rect is zero — a stub that invented sizes would have tests asserting geometry
  that does not exist. Geometry is verified in a browser, which is what `qa-qc` is for.
- `CSS`, `DOMParser`, `URL`, `Blob`, `FileReader`. Each was found by a component throwing
  `X is not defined` at the moment it was exercised.
- **`fetch`, closed.** jsdom ships a real one, so a component test that forgets its fixture makes
  an actual request: green locally, hanging in CI, and the failure names a timeout rather than the
  missing seam. It throws with a message naming the seam to use instead.

### The render helper

One helper, `renderPanel` in `tests/support/render.tsx`, mounting the same providers as
`src/app/layout.tsx` in the same order. A test that assembles its own stack will one day assemble
a *different* one from the app's, pass, and be lying.

```ts
renderPanel(<Thing />)                                  // en, ltr, light
renderPanel(<Thing />, { locale: "fa" })                // Persian, and rtl with it
renderPanel(<Thing />, { theme: "dark" })               // the class useThemeVersion watches
renderPanel(<Thing />, { queryClient })                 // a pre-seeded cache
```

`locale` brings direction with it, exactly as in the app — they are one setting, not two. The
helper also calls RTL's `cleanup()` itself: RTL registers that as an `afterEach` only when it
recognises a framework's globals, and `node --test` exposes none, so without it `screen` queries a
body holding every tree the file has rendered and the second test fails with *"found multiple
elements"*.

`tests/components/harness.test.tsx` tests the helper against itself. A helper that silently drops
a provider looks exactly like one that does not.

### Where tests live

```
tests/support/      the DOM bootstrap, the render helper, the rules — not tests
tests/design-system/  no-literals, token snapshot
tests/gates/        the enforcement rules, run against tests/fixtures/gates/
tests/lib/          pure logic: formatters, calendar, branding
tests/contract/     the adapters against the spec, enumerated from it
tests/<area>/       pure logic per subsystem — palette, tree, audit, permissions, …
tests/hooks/        hooks, in jsdom (`*.test.tsx`)
tests/components/   rendered components, in jsdom (`*.test.tsx`)
```

Component data comes from **`src/catalog/fixtures.ts`** — the same declarations the catalogue
renders every state from. Phase 3's `src/lib/api/fixtures/` is a `Transport`: right for the
adapter and for E2E, and not what a component takes, which is props. Neither is a reason for a
test to invent a third set.

### Reference tests

Three, written to be copied:

- **Pure** — any of `tests/lib/`, `tests/audit/diff.test.ts` most of all: names that state a
  behaviour, and a property test that the diff segments reassemble into both originals exactly.
- **Hook** — `tests/hooks/useDelayedFlag.test.tsx`. Time is mocked with `mock.timers` and moved
  to the edge and one tick past it; every state change goes through `act`.
- **Component** — `tests/components/schema-form.test.tsx`. All four things a component test is
  for: more than the success state, keyboard operation, `AppError.fields` landing on the right
  nested input, and both locales through one component. Nothing in it asserts on a class string.

## The accessibility sweep

`npm run e2e:a11y` runs axe over **every catalogue entry in every declared variant and state**, in
**four combinations** — light/dark × ltr/rtl — because dark is where contrast fails and RTL is
where layout does. 81 tests, under two minutes.

**What it does not catch, said plainly**, because a green gate is the easiest thing in this repo
to mistake for an accessible panel. It finds missing names, contrast, roles and invalid ARIA. It
does not find a focus order that jumps, a keyboard trap, focus that never returns from a dialog,
an announcement that is present and useless, a control reachable only by hover, or motion that
ignores `prefers-reduced-motion`. Those are the manual walkthrough in `qa-qc`, and the gate's own
failure message says so.

Three things about it are deliberate and were each learned the hard way:

- **It sweeps the preview cells, not the page.** The first version swept whole entry pages, and 77
  of 79 reported the same violation — the catalogue's own "related" links. One finding in the
  catalogue's markup wearing the name of every component in turn. A verdict on `Button` has to be
  about the button; the page around it is swept once, separately.
- **It never enters an iframe.** `iframes: false` stops axe *running* in a frame but not
  `AxeBuilder` *injecting* into one, and injecting into a third-party frame that will never load
  hung `YouTubeEmbed` for two minutes. `.exclude("iframe")` is what actually keeps it on this
  origin.
- **`withTags()` and `.options()` do not compose.** `withTags` writes `runOnly` into the options
  object, so a later `.options({ iframes: false })` replaces it — and the sweep silently started
  running best-practice rules, reporting `landmark-one-main` against components that are not
  pages. They go in one object now.

**Which rules run.** Both sweeps run `wcag2a · wcag2aa · wcag21a · wcag21aa · wcag22a ·
wcag22aa · best-practice`, from one `TAGS` list. Every page-level finding the route sweep had
missed — no `<main>`, no `<h1>`, two banners — was in `best-practice`, and WCAG 2.2's
`target-size` found 220 targets on its first run. The **cells** switch off the rules that
are about a page, by name and with a reason, in `PAGE_ONLY_RULES`: `landmark-unique` (a catalogue
page draws one landmark component thirty times) and `heading-order` (a heading's level is relative
to the page it is placed in). They were chosen by measuring what fired on cells with nothing off,
not by guessing. **Not `experimental`**: three of its rules found real defects
and each of those issues switches its own rule on by name; a whole tag axe calls unsettled can
change its verdicts under an upgrade. Every **route** is also swept once at 375 × 812, light, in
both locales, because below `lg` a page is laid out again rather than shrunk.

### Known findings

`e2e/a11y-suppressions.ts` holds what the gate knows about and does not fail on, and every entry
carries **either** a `reason` (the tool is wrong, here is why) **or** an `issue` (the tool is
right, here is where it is being fixed). A list of rule ids with neither is how a gate gets
widened one id at a time until it reports nothing.

**An unused entry fails the build.** A rule that stops firing means the defect is fixed, and an
exception outliving it is a hole nobody knows is open — so closing the issue is what removes the
entry, and forgetting turns the gate red.

## The visual suite

`npm run e2e:visual` captures every catalogue entry in five combinations — desktop × light/dark ×
ltr/rtl, plus one at 375px — and produces **two** artefacts per capture. 80 tests, **30 seconds**,
~14 MB of committed baseline.

The pairing is the whole design, and it is the answer to this skill's own objection two sections
below: *"snapshot tests of whole trees are re-approved without reading, so they detect nothing."*
A pixel baseline is exactly that failure in image form, and the weakness is approval fatigue
rather than false positives.

- **A screenshot** of the matrix region catches what only pixels can: overlap, spacing, a border
  that vanished, a layout that did not mirror.
- **A computed-style snapshot** — colour, background, border (its colour, style and width, the
  latter two), size, weight, padding, radius, and `opacity` and `cursor` (the two
  halves of a disabled control), per cell — records it as text.

So a token change arrives as a line a person can read:

```
- default | button | rgb(255,255,255) | rgb(70, 95, 255) | … 
+ default | button | rgb(255,255,255) | rgb(79, 70, 229) | …
```

naming the component and the state, beside the image. The picture says something moved; the text
says what. Proved by changing `--color-brand-500` and reading the diff.

**Which properties is half the question and which elements is the other half**, and one case is
where the two came apart. `Slider` faded its disabled state on `SliderPrimitive.Root` — a
`<span>` with no background, no border and no text of its own — and `opacity` composites rather
than inheriting, so every element the snapshot *did* record reported `opacity: 1` while
rendering at half. Adding the column without a matching clause in the element rule would have
re-recorded 392 baselines and still not shown the defect. So an element now earns a line when it
**fades**, alongside painting, rewriting text, being a control and being the cell's root: 435
elements across 11 entries were faded and unrecorded, and one of them was the defect the issue
was opened for.

The region, not the page: a full-page shot is 132 KB against 13 KB and changes whenever an entry's
*prose* does — which is how a reviewer learns to approve without looking.

### Updating a baseline

```bash
npm run e2e:visual -- --update-snapshots
```

Deliberate, and reviewable: the text snapshot changes in the same commit, so the pull request
carries something readable next to every image it asks somebody to accept.

### Flake, and what had to be pinned

Verified by five consecutive runs of an unchanged build: 80 passed, five times.

- **The clock is fixed.** `AuditTimeline` and `NotificationCentre` render relative times, so their
  cells read "3 hours ago" and change **every hour** — a suite that goes red overnight on its own
  and teaches everyone to re-baseline without looking. Pinned with `page.clock`, not by freezing
  dates into the fixtures, because those are also what the catalogue shows a reader.
- **Animation, transition and the caret** are disabled, and the platform scrollbar hidden.
- **Iframes are hidden.** The suite blocks off-origin requests, so `YouTubeEmbed`'s frame renders
  whatever a browser puts in a refused frame — and whether that landed before or after paint
  varied by run: **18% of the image differed** between two runs of the same build. Hidden rather
  than skipped, so the frame's box and position are still checked.
- Fonts need nothing: Vazirmatn is vendored and Outfit comes through `next/font`.

## Which engine runs what

| suite | Chromium | Firefox | WebKit | Pixel 7 (touch) |
|---|---|---|---|---|
| sign-in, the guard, sign-up, Persian sign-in | ✓ | ✓ | ✓ | ✓ |
| the catalogue's standalone flows (list, form, palette, editor, mask, stepper…) | ✓ | ✓ | ✓ | ✓ |
| landmarks, focus clearance, drawer, sheet, headers, reflow, targets | ✓ | ✓ | ✓ | ✓ |
| every state × every combination, and every entry's sideways check | ✓ | — | — | — |
| `a11y`, `visual` | ✓ | — | — | — |

`npm run e2e` is Chromium; `npm run e2e:engines` is the other three columns, and CI's
`engines` job runs it after `visual`.

**Why not all of it everywhere.** The engine-specific defects this repository has found are
all about behaviour: a UA sheet's `direction` on a `tel` input, scroll-on-focus
ignoring `scroll-padding`, a `visibility` transition that swallows `focus()`.
The flows reach those. The per-entry sweeps measure the catalogue's geometry and axe's
reading of it, where three engines would mostly repeat one answer at three times the minutes.

**The phone is a Chromium profile with `isMobile` and `hasTouch`**, which runs on the browser
already installed. It is the only place the coarse-pointer branches run in a browser:
`(pointer: coarse)` matches, `--app-density` is 1 rather than 0.85, and a button is 44px
rather than 37. `targets.spec.ts` asks for `hasTouch` itself. The rest inherit it.

## Design-system enforcement

Two tests that are not about behaviour at all:

- **no-literals** — `tests/design-system/no-literals.test.ts` fails on a hex, a colour
  function, an arbitrary Tailwind value (`bg-[#fff]`, `text-[10px]`) or an arbitrary opacity
  under `src/components/`, `src/layout/` and `src/catalog/`. It found 54 on its first run.
  The escape hatch, and what counts as a literal at all, is in `design-system`.
- **token snapshot** — `tests/design-system/tokens.test.ts` resolves the semantic tier
  through its `var()` chain in both themes, records it in `__snapshots__/palette.txt`, and
  measures every text step against the surface behind it. Changing a colour is a diff that
  shows the value *and* its contrast consequence. It caught a contrast figure that had been
  wrong in `design-system` for four issues.

## Test the gates, not just the code

Every enforcement rule is a claim about source it has never seen. Four of this repo's gates
have been wrong — two crying wolf, one silent while an entire English sidebar shipped, one
flagging the example inside its own doc comment — and **three of the four were found by
accident**.

So each scanner takes `--root <dir>` and `tests/gates/scanners.test.ts` runs it twice: over
`tests/fixtures/gates/bad/`, asserting it reports each specific offence, and over
`tests/fixtures/gates/good/`, asserting it reports nothing.

The good fixture is the important half. It holds every false positive that has actually
happened here — the message key `right-click-here`, the return type `=> Promise<Option[]>`,
the `left-1/2` centring idiom, a hex inside a comment. A rule that cries wolf is a rule
someone eventually argues their way around.

Both directions are proved by breaking the rule on purpose. Widening the inset pattern back
to `right-[\w-]+` fails the good fixture; narrowing the padding rule so it stops seeing
`pr-*` fails the bad one with *"exited 1 but never mentioned pr-2"* — which is the failure
mode that let a whole English sidebar through three reviews.

## What not to test

- Radix's behaviour. It is tested upstream; testing that a dialog traps focus is testing
  someone else's library.
- Exact class strings. That asserts implementation, breaks on every restyle, and catches
  nothing real.
- Snapshot tests of whole trees. They are re-approved without reading, so they detect nothing.

## Rules

- **Every bug gets a regression test** before the fix is merged.
- Tests are deterministic. No wall-clock, no real network, no `Math.random()` without a seed.
- A test name states the behaviour: `maps server field errors onto nested GROUP paths`.
- Coverage is a diagnostic, not a target. A covered line that asserts nothing is worse than
  an uncovered one, because it reports safety that does not exist.

## Related

- Manual gates that automation cannot cover: `qa-qc`. Adapter contracts: `data-layer`.
- The code standards these tests assume: `senior-frontend`.
