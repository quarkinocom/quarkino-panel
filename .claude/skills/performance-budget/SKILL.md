---
name: performance-budget
description: The performance ceilings this base holds itself to — bundle weight, large-table behaviour, chart and editor cost, and what to do when a budget is exceeded. Use when adding a dependency, building a data-heavy screen, or reviewing a slow one.
---

# Performance Budget

An admin panel is opened once and kept open all day. That changes what matters: first load is
paid once, but a list that stutters is paid a hundred times a day by someone doing their job.

## Where the numbers are

**Not here.** The figures a build measures are in `performance-baseline.json`, written by
`npm run bundle:update` and read by `npm run bundle:check`, so they cannot go stale in prose.
This file used to quote them — 808 KB in total, 291 KB for the lightest route — and went on
quoting them while the build grew half again past both.

What this file does hold is the **ceilings**, and `check-counts.mjs` reads each one against
`scripts/bundle-budget.mjs`, the module that enforces it.

The floor still matters more than the peak. `/blank` renders nothing, so whatever the baseline
records for it is what the shell costs — the layout, the palette, the notification centre, the
tour runtime, next-intl and TanStack Query — and every route pays it before it renders anything
of its own.

### Two builds, measured on 2026-09-27

A record, not a claim: this is what was measured before setting the ceilings. The *full tree*
includes the inherited showcase routes; the *panel-only build* is the same tree without
them.

| | the full tree | the panel-only build |
|---|---|---|
| Total client JS | 1,226.0 KB gzipped, 68 chunks | 981.4 KB, 40 chunks |
| Heaviest route | 459.2 KB, `/catalog` | 453.2 KB, `/catalog` |
| The dashboard, `/` | 415.9 KB | 366.7 KB — an empty grid |
| `/signin` | 276.2 KB | 276.3 KB |

**The ceilings are set against the full tree**, because that is the larger build: a ceiling it
already crossed would be red on every run. They may be lowered when the showcase routes go.

## Budgets

| Thing | Ceiling |
|---|---|
| Any single new chunk | 100 KB<!--#bundle-chunk-ceiling--> gzipped, or it is `dynamic()`-imported |
| Total client JS growth per PR | +20 KB<!--#bundle-growth--> gzipped without a written reason |
| **First Load JS growth, per route** | **+20 KB gzipped without a written reason** |
| **Total client JS, whatever the steps** | **1300 KB<!--#bundle-total-ceiling--> gzipped** |
| **First Load JS, any one route** | **500 KB<!--#bundle-route-ceiling--> gzipped** |
| Table interaction (sort, filter, page) | under 100 ms to first paint of new rows |
| Typing in a filter input | never blocks; debounce the query, not the keystroke |

The growth budgets are a ratchet: they catch a step and cannot see where the steps have led.
The two absolute ceilings are what they had been missing. They sit about three growth
steps above the base as measured, so a feature does not trip them and the next third of a
megabyte is a decision somebody writes down.

Exceeding a budget is allowed — silently exceeding it is not. Record the reason. A ceiling's override names how
far it goes — `{ "kind": "route-ceiling:/catalog", "reason": "…", "upToKb": 520 }` — because an
override that names only its kind excuses that kind for ever.

## How the numbers are produced

```bash
npm run build && npm run bundle          # measure and print
npm run bundle:check                     # fail if a budget is exceeded
npm run bundle:update                    # rewrite performance-baseline.json
```

Next 16 with Turbopack prints no per-route First Load JS, and its build manifest carries no chunk
attribution — which is why this used to be a hand measurement with a caveat telling you not to
quote a route-level figure. **Route attribution turned out to be achievable, just not from a
manifest: serve the build and read the HTML.** Every route's document names the chunks a browser
fetches before it can paint, which is First Load JS by definition, and unlike a manifest it cannot
drift from what is served because it *is* what is served.

Two things that make the figures true rather than plausible, both learned by getting them wrong:

- **The report signs in.** Without a session every protected route redirects, and the report reads
  the sign-in page's HTML fourteen times — fourteen identical numbers, none of them the route they
  are labelled with. The first version did exactly that and looked entirely convincing.
- **The auth pages are measured signed out**, because signed in they redirect, and a 307 has no
  HTML in it and measures as a very tidy 0.0 KB.

### The baseline is committed on purpose

`performance-baseline.json` holds the last agreed numbers, and the check fails when the build
disagrees with it by more than rounding. That is not bureaucracy: it means **bundle growth arrives
as a line in the diff of a pull request**, where somebody reads it, rather than as a number in a
log nobody opens. Update it with `npm run bundle:update` and commit it with the change that moved
it.

Exceeding a budget is allowed; doing it silently is not. An override goes in the same file,
carries a written reason, and **names the breach it was written for rather than the kind**:

```json
"overrides": [
  {
    "kind": "chunk-ceiling:/reports",
    "reason": "The report route draws four charts in its first paint; splitting them costs a waterfall the operator sees.",
    "upToKb": 180,
    "issue": "#NNN"
  }
]
```

- **A chunk over the 100 KB ceiling is only a breach when a route's first load fetches it.**
  The report records which routes do, and a chunk nothing's initial HTML names — ApexCharts, the
  editor — is loaded on demand and passes with no override at all. The ceiling exists so a heavy
  dependency is loaded deliberately; a dynamic import *is* the deliberation. The override that
  used to say so for ApexCharts was `{ "kind": "chunk-ceiling" }`, and it would have excused the
  next 400 KB chunk on every route in the panel.
- **A ceiling override is scoped to a route and bounded by `upToKb`.** Past that it fails again.
- **A growth override is spent by the update that accepts it.** `bundle:update` stamps `spent`
  with the day, and a spent override excuses nothing — the growth it was written for is now the
  baseline, so the next step up is a new decision.

### Why there is a per-route budget as well as a total

The total misses the regression that matters most. Importing something **another route already
loads** moves no new bytes into the build and still adds them to this route's first load —
demonstrated by adding a vector map to `/blank`: **+69.4 KB of First Load JS, and the total grew
by nothing at all.** A budget watching only the total would have passed it.

## Heavy things and how they are loaded

Every one of these is `dynamic()`-imported and never in the shared bundle:

- **ApexCharts** — **149 KB gzipped**, the largest single client chunk by a wide margin
  (the next largest is 74 KB). Charts load per widget, never on a route that has none.
- **A rich-text editor** (Quarkino's `RICHTEXT`) — load on field mount, not on page load.
- **A terminal / console viewer** — load on open.
- **FullCalendar**, **jVectorMap** — route-level only.
- **A code/YAML editor** — on demand.

## Images: hurried where painted, and nowhere else

`next/image`'s `priority` is a **preload**, and a preload is fetched whether or not the element
is ever painted. Its default `loading="lazy"` is the mirror mistake above the fold. So:

- **An image painted first at every width takes `priority`.** Lazy on the page's largest paint
  is LCP waiting on a request the browser was told not to hurry — the not-found page measured
  LCP 404 ms behind FCP on a throttled phone until it stopped.
- **An image hidden at some widths does not.** A lazy image under `display: none` is never
  requested; a `priority` one always is. `/signin` fetched its texture and its mark on a phone
  and drew neither. `GridShape` and `BrandLogo` take `priority` from the caller for this reason.
- **A drawing in one of the panel's own colours is not an image.** Two themed SVG files, one per
  theme, cannot be prioritised correctly — the server does not know which theme will paint — and
  a hex in a file cannot follow a fork's brand. Inline it in `currentColor` with a token class,
  as `NotFoundArt` does: no request at all.

## Large tables

Quarkino's content and audit lists will be large.

- Pagination, sorting and filtering are **server-side**. Never fetch a page to sort it in the
  browser — the result is wrong the moment page 2 exists, and slow either way.
- Virtualise past ~100 visible rows.
- Row components are memoised, and the row's props are stable — an inline object or lambda in
  the parent defeats the memo and is the usual cause of a janky table.
- Column definitions live outside the render, not rebuilt each pass.

## Real-time surfaces

Live log and stream views run over WebSocket.

- Cap the retained buffer and drop from the head; an unbounded log view will eat the tab.
- Batch DOM writes on an animation frame; do not render per message.
- Pause rendering when the panel is hidden (`document.hidden`), and reconnect with backoff.

## Adding a dependency

Ask, in order: is it in the framework already; is it 10 lines of our own code; what does it
cost gzipped; is it tree-shakeable; is it maintained. Then record the answer in the PR.

This repo removed four unused dependencies in phase 0, one of which carried a critical
advisory. Unused weight is not free — it is attack surface plus audit noise.

## Measuring

Measure before optimising and after — always with a real number, never an impression.

Bundle size in CI with a visible diff is the goal and is **not yet in place**; see the caveat
above. Until it is, a PR that adds a dependency states its measured gzipped cost in the
description. An unexplained jump blocks the merge once the check exists.

## Related

- What loads on the dashboard: `analytics`. Table mechanics: `component-standards`.
- Window and connection lifecycle, where the leaks are: `window-manager`.
