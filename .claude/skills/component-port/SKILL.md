---
name: component-port
description: How a component found somewhere else — a shadcn block, a snippet from a gallery, an AI-generated card — becomes a component of this base. Read it before writing a line of the port, and again before calling the port done. The owner supplies these one at a time and there will be many.
---

# Porting a component into the base

The owner finds components they like and hands them over with the original source
attached. **The source is a sketch of an idea, never an implementation this repo can
take.** Every one so far has been written for a single application, in one language,
in one writing direction, against a palette that is not ours.

> **A pasted snippet has never once passed the gates unchanged, and the gates are the
> smaller half of the problem.** Three of the first port's defects were invisible to
> every gate and visible only to somebody looking at the screen.

So the port has three phases and they do not overlap: **audit**, then **build**, then
**verify**. Skipping the audit produces a component that lints clean and is wrong.

## 1. Audit — before writing anything

Read the source and answer all of these **in writing**, in the reply to the owner.
The answer "it was fine" is only allowed once the question has actually been asked.

### What is it, really?

- **What does it do, in this panel's vocabulary?** The name on the gallery is
  marketing. The first port arrived as "Tooltip" and was not one: a tooltip is a hint
  about a control, and this expanded a status indicator into a table of readings.
  Naming it `Tooltip` would have put a second, incompatible thing behind a word this
  repo already uses.
- **Does it already exist?** Ask the catalogue first, by the seven steps in
  `component-catalog` — *Before you build anything*. The overlap is usually partial
  and the answer is often "this is `X` with one new behaviour", which is a smaller
  change.
- **What does it sit beside, and what is the boundary?** Whatever comes out of this
  is the entry's `whenNotToUse`, and `component-catalog` is right that it is the
  field that matters — a component nobody knows the limits of gets forked the first
  time somebody hits one.
- **Is any of it product vocabulary?** Sample rows love saying *order*, *region*,
  *coupon*. `panel-foundation` — could this file drop into another screen unchanged?

### What would fail a gate

Each of these is a rule with a scanner behind it, so the cost of missing one is a red
build rather than a defect. Fix them while writing, not after.

| in the source | in this repo |
|---|---|
| `bg-teal-400`, `#F04438`, `max-w-[250px]` | semantic tokens; `tests/design-system/no-literals` |
| `left-0`, `pr-2`, `text-right`, and `left`/`right` in animation | logical properties; `check-logical-properties` |
| `z-20`, `z-[9999]` | the one scale in `globals.css`; `check-z-index` |
| `"Show status details"`, `"Latency"` | `messages/en.json` **and** `messages/fa.json`; `check-hardcoded-strings` |
| no catalogue entry | `src/catalog/entries/<Name>.ts` + `cells/<Name>.tsx`, named in `meta.ts` and `render.tsx`; `catalog.mjs --check`. **The entry is what "in MCP" means** — there is no second step |
| a palette step (`bg-brand-500`) | the semantic tier; `check-brand-palette` |

### What no gate will catch

This is the half that matters, and every question here has already been the answer
to a real defect.

- **Does it add a dependency?** Name what it costs gzipped and what in the repo
  already does the job. Two of these are already decided and are **not** yours to
  re-open:

  - **Animation is `motion`, through `@/lib/motion`.** `import { m } from "@/lib/motion"`
    and write `m.div`; `motion.div` throws by design, because the full import drags the
    engine into your chunk while `m` takes its features from the provider in the root
    layout. That provider sets `reducedMotion="user"`, which is what keeps the property
    the CSS block gave us — no component opts in, and none can forget. CSS is still the
    right answer for a transition or a keyframe; reach for `m` when the effect needs
    springs, gestures, shared layout or orchestration.
  - **Icons are `lucide-react`.** Per-icon imports, tree-shaken. The old rule was inline
    SVG on the argument that a package is a dependency taken on for sixteen paths — that
    argument was about scale and stopped holding at two hundred. Existing inline glyphs
    stay; rewriting working paths is churn.

  Anything else — `@dnd-kit`, `shiki`, `@number-flow/react`, `date-fns`, `input-otp` — is
  a real decision each time. Say what it costs, say what it replaces, and expect the
  issue to carry `parallel::exclusive`, because a lockfile is one file and five worktrees
  cannot each add to it.
- **Can a keyboard reach it? Can a finger?** Sources are written for a mouse.
  `onMouseEnter` and nothing else means the content does not exist for anybody
  arrowing through the page, and does not exist on a phone at all. Open on hover
  **and** focus; on `(pointer: coarse)` the trigger toggles — `Tooltip` already
  records the reasoning and `useMediaQuery` already reads the query.
  Watch the interaction between the two: a tap raises focus *and* a click, so
  honouring both opens and closes inside one gesture.
- **What does it say to a screen reader?** A real `<button>`, `aria-expanded`,
  `aria-controls`, `inert` on what is not on screen, and the right element for the
  content — key/value pairs are a `<dl>`, not a stack of divs.
- **Does it portal, and can it afford not to?** Anything drawn outside its own box is
  clipped by an ancestor hiding overflow and covered by fixed chrome. If an effect
  forbids portalling — a shared filter, a shared layer — say so in `whenNotToUse`
  **and** raise the open surface to the layer the other hover surfaces use.
- **Where does its background come from?** A colour painted by a *sibling* is
  invisible to a contrast checker, which then measures the text against the page. Every
  element that carries text carries its own background.
- **What happens to the content it was not written for?** Long labels, Persian, six
  rows, one row, none. The source's fixed 200px panel clipped the readings off the
  edge the moment a label wrapped. Fixed sizes are the default failure: measure, or
  give a floor and a ceiling and let the content choose.
- **The five states.** `loading-and-feedback` and `component-standards`. Empty is not
  zero.

### Then say what you found

A short table in the reply: what the source did, what this repo does instead, why.
The owner is choosing which of these to accept — a port that quietly "fixed" fourteen
things is a port nobody reviewed.

## 2. Build

One commit per component, on the branch the owner named. In it: the component, its
catalogue entry and renderer, any fixtures, the messages in both locales, the test,
and any `globals.css` the component needs. `npm run catalog` after touching
`meta.ts`, or lint fails on a stale index.

**The catalogue is one file per entry**, deliberately: `src/catalog/entries/<Name>.ts`
holds the data half (no React — `scripts/catalog.mjs` imports it directly), and
`src/catalog/cells/<Name>.tsx` holds the JSX half. `meta.ts` and `render.tsx` are
indexes, so adding a component is a new file plus two one-line insertions into two
ordered lists — which git merges by itself, where a fifty-line object dropped into the
middle of one array does not. Helpers only your cell uses live in your cell's file.

Split the part that can be *wrong* from the part that is merely drawn —
`editor-direction.ts` and `status-readout-side.ts` are the pattern. jsdom lays nothing
out, so arithmetic left inside a component is arithmetic no test can hold. A file in
`src/components/ui/` that is not itself a component goes in `NOT_A_PRIMITIVE` in
`scripts/catalog-rules.mjs`.

## 3. Verify — and the gates are the easy part

`npm run verify`, then `npm run build` **before** any Playwright gate: `npm start`
serves the last build, so a new catalogue route is a 404 in `e2e:a11y` until the build
is redone. Then `e2e:a11y`, `e2e:visual`, `bundle:check`.

Then open the page, and look at all of it:

- [ ] **Closed as well as open.** The first port's trigger lost its glyph entirely
      while shut — an opaque panel of the same size sitting over it at the same
      z-index — and every gate passed, because the gates look at the open state.
- [ ] **Both themes**, and **both directions** (the catalogue's own LTR/RTL switch).
      An inline side must mirror; a block side must not.
- [ ] **A narrow viewport.** Below `xl` the content column meets the sidebar, and
      anything drawn to the inline-start goes under it unless it was raised.
- [ ] **The longest content it will ever get**, in Persian.
- [ ] **The console**, on the page, in the browser. Rule 8.
- [ ] **Computed styles, not the screenshot.** Three defects in this repo were visible
      only in a computed value.

### The browser harness lies, in ways that look like your bug

Learned the hard way, more than once:

- **A hidden pane freezes transitions, and every transitioned property lies with
  them.** `getAnimations()` says `running` with `currentTime` stuck at 0, and
  `getComputedStyle` reports the value the property is moving *from* — not only for
  geometry. A toolbar button with `transition: color` read as the light theme's colour
  in the dark theme, and looked exactly like a token that had failed to switch. It is
  not a broken selector and it is not a broken token: inject
  `transition: none !important` before reading anything, or front the tab. Also,
  `requestAnimationFrame` never fires in a hidden pane, so `await`-ing one hangs the
  whole call — use `setTimeout`.
- **An unfocused window fires no focus events.** `element.focus()` sets
  `document.activeElement` and dispatches nothing, so a component that opens on focus
  looks dead.
- **`user.click` is a mouse.** Testing the coarse-pointer branch needs
  `user.pointer({ keys: "[TouchA]", target })`, or the test exercises the branch that
  does not run on the device the branch exists for.
- **A stale `next start` outlives the run** and serves an older build to every
  Playwright project. Check the port before believing a failure.

## Related

`panel-foundation` for what may exist here at all · `component-standards` and
`design-system` for how it is written · `a11y-rtl` · `component-catalog` for the
entry · `testing` for which extension the test takes · `definition-of-done`.
