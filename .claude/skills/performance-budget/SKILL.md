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

The floor still matters more than the peak. The lightest signed-in route
(`/engagement/cases/documents`, a page of one note) is what the shell costs — the layout, the
sidebar and its icons, the palette, the notification centre, the tour runtime, next-intl and
TanStack Query — and every route pays it before it renders anything of its own. Below it,
`/_not-found` is the root layout alone and `/_global-error` is React and Next's runtime with a
button: about 150 KB nobody here can remove.

### The standard, and why the gate is per route

The figures people budget against are per page: about **170 KB** of compressed critical-path
JavaScript (web.dev's rule of thumb) and about **200 KB of First Load JS a route** for a Next.js
app. Both measure what one visitor waits for. The sum of every chunk of every route is not a
standard figure — no visitor downloads it, and it moves by a few hundred bytes a page whenever
something every page renders changes. Until 2026-12-22 that sum was the headline gate here
(1300 KB, overridden up to 1600 KB) while every route started at 393–469 KB. Now the per-route
ceiling is the gate, and the sum is printed and decides nothing.

200 KB is the target, not the ceiling: the framework floor alone is about 150 KB, so a
signed-in route at 200 KB would leave the whole shell 50 KB. The ceiling is a ratchet set
just above the heaviest route as measured, and each lowering is a step towards 200.

### Measured on 2026-12-22

A record, not a claim. First Load JS, gzipped, with the `noModule` polyfills (38.7 KB, fetched by
no supported browser) left out of both columns; the report used to count them.

| | before | after |
|---|---|---|
| Lightest signed-in route | 354.6 KB | 318.3 KB |
| Heaviest route | 459.1 KB, `/catalog` | 439.8 KB, `/content/entries` |
| The dashboard, `/` | 404.1 KB | 370.2 KB |
| `/signin` | 250.9 KB | 251.1 KB |
| An English document, `/` | 132.4 KB | 27.2 KB |
| A Persian document, `/` | 148.4 KB | 30.6 KB |

Two changes did it. **Every screen's messages rode in every document**: the root layout handed
the whole catalogue to the client, three quarters of it the `screens` namespace, so each page now
hands over its own (`i18n`). **Every form field was in the shell**: the admin layout registered
the whole field registry, so every route loaded the date, time, media and reference pickers.
Each form host registers what it draws, and the page engine loads its form when one is drawn —
which takes about 30 KB off a list or record page and adds about 8 KB to a page that draws a
form on the server, the price of the boundary.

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

## Budgets

| Thing | Ceiling |
|---|---|
| **First Load JS, any one route** | **445 KB<!--#bundle-route-ceiling--> gzipped**, the gate; coming down towards 200 KB<!--#bundle-route-target--> |
| First Load JS growth, per route | +20 KB<!--#bundle-growth--> gzipped without a written reason |
| Any single chunk a route loads at first paint | 100 KB<!--#bundle-chunk-ceiling--> gzipped, or it is `dynamic()`-imported |
| Client JS, all chunks together | reported, not budgeted |
| Table interaction (sort, filter, page) | under 100 ms to first paint of new rows |
| Typing in a filter input | never blocks; debounce the query, not the keystroke |

The route ceiling is a ratchet. It sits just above the heaviest route as measured, so the next
route that would be heavier than any before it is a decision somebody writes down, and it is
lowered whenever the routes come down. It is not raised to fit a route: that route gets an
override that names it and how far.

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
- **The `noModule` polyfills are left out.** Every document names them and no browser this panel
  supports fetches them; counted, they put 38.7 KB on every route.

The report also weighs a few documents, gzipped, in English and in Persian: what a page carries
besides its scripts, the messages above all. Reported, not budgeted.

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

### Why the total is not a gate

The total misses the regression that matters most. Importing something **another route already
loads** moves no new bytes into the build and still adds them to this route's first load —
demonstrated by adding a vector map to `/blank`: **+69.4 KB of First Load JS, and the total grew
by nothing at all.** And it moves on changes nobody waits for: handing each page its own
messages grew the total by 14.2 KB while every route moved by 0.2 to 0.3 KB. So the baseline goes stale when a *route* moves, and the total is printed beside
the route figures for whoever wants it.

A stale baseline is a **note, not a failure**. The ceilings and the per-route growth budget
fail the build; a route that moved inside them is printed under `Note:`. Failing on it made
every queued pull request that touched a page invalidate the next one's figures, so each had
to be measured and merged alone. The job prints and uploads the measured file on every run:
commit it with the change that moved the routes when the drift is worth a line, and always
before growth from several changes adds up towards the 20 KB budget.

### What a route's first load is made of

`scripts/bundle-analyse.mjs` runs in the bundle job after the check and prints, for the framework
floor, the root layout, the lightest signed-in route, the dashboard and a screen, the compressed
bytes by package and by file of ours, from Turbopack's own analyser. Read it for **attribution**,
not totals: it estimates each module's share on its own, and its sums run above the report's.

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

Measure before optimising and after — always with a real number, never an impression. The
bundle job prints every route's figure against the committed baseline and what the first loads
are made of; a pull request that adds a dependency states its measured gzipped cost as well.

## Related

- What loads on the dashboard: `analytics`. Table mechanics: `component-standards`.
- Window and connection lifecycle, where the leaks are: `window-manager`.
