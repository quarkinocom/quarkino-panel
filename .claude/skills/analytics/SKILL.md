---
name: analytics
description: Dashboards, metric cards and reporting — what belongs on screen, how widgets behave, data freshness, and the rule that the panel never computes. Use when building the dashboard, adding a widget, or putting any number on a screen.
---

# Analytics

> **The panel reports; it does not compute.**

Every number on screen is resolved by the backend and rendered here. If a metric does not
exist as a widget, it does not exist — request it from the backend rather than aggregating
across list endpoints in the client. **Client-side maths over paginated data is wrong the
moment page 2 exists**, and slow either way.

For the craft of the chart itself — type, colour, axes, legend, tooltip — use `dataviz`. This
skill covers what belongs on the screen and how it behaves.

## What the backend gives us

Quarkino Core's dashboard is fully server-composed:

```
GET /admin/dashboard/            layout WITH each widget's data already resolved
GET /admin/dashboard/widgets     the catalogue this admin may add, capability-filtered
GET /admin/dashboard/widgets/{key}   re-resolve one widget (the card's refresh button)
PUT /admin/dashboard/layout      persist the arrangement
```

One request paints the whole dashboard. **Never hardcode a widget list** — the catalogue is
already filtered by capability, and hardcoding undoes that.

The panel should express "a widget that resolves itself" generically, so a widget's data
source can change without the dashboard changing.

## Choosing what to measure

- **Five to nine metrics per screen.** Past that nothing is prominent and the screen stops
  being read.
- **Every metric names a decision.** Finish the sentence: *"when this moves, someone does
  ___."* If you cannot, it is trivia — cut it.
- **A bare number means nothing.** Pair it with a comparison (prior period, target,
  threshold), and state its unit and range. "142 orders" is decoration; "142 orders, +18% vs
  the prior 30 days" is information.
- **Match the metric to the role.** The backend already filters by capability; do not undo
  that by composing one dashboard for everyone.

## Freshness and trust

Numbers lose authority the moment someone suspects they are stale.

- Show **when** the data was resolved. Soft (cached) versus hard (re-queried) is a product
  feature, not an implementation detail — the card says what it is showing and offers to
  re-query.
- A hard refresh is slower; show that it is working. Silent staleness is worse than a
  visible spinner.
- If the range is UTC and a number could be read as "today", say so.

## Widget behaviour

- **Loading is per widget, not per page.** The dashboard paints as data arrives.
- **Errors are isolated.** A widget that fails degrades to an error card with a retry; it
  never takes down the dashboard.
- **Empty is not zero** — and an empty widget is a place to put the link that fills it.
- Layout is persisted per admin. Drag-to-arrange must be keyboard-operable too, or it is not
  a feature for everyone.

## Export

Where an export exists it **respects the active filters**, and the UI says how many rows it
will contain before it runs. An export that silently covers a different set than the screen
is a data-integrity bug in the user's eyes, whatever the code does.

## Review checklist

- Does every number have a comparison, a unit and a visible range?
- Can the reader tell how fresh it is, and re-query it?
- Does one failing widget leave the rest usable?
- Is empty visually distinct from zero?
- Is anything computed in the browser that should be a backend widget?

## Related

- Chart craft: `dataviz`. Card and state mechanics: `component-standards`. Load cost:
  `performance-budget`.
