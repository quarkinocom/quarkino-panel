---
name: dataviz
description: Chart craft — picking the form, colour that carries meaning, axes, legends, tooltips, and the small-multiple and sparkline cases a panel actually needs. Use when building any chart, sparkline, gauge or meter.
---

# Data Visualisation

`analytics` decides what belongs on screen. This decides how it is drawn.

Charts here render with ApexCharts (already in the repo, `dynamic()`-imported per
`performance-budget`). The library's defaults are a visual regression — every chart is
configured from the token layer.

## Choosing the form

| Question the reader has | Form |
|---|---|
| How did this change over time? | Line; area only when the volume itself matters |
| How do a few categories compare? | Horizontal bar, sorted by value |
| How is one whole divided? | Bar or stacked bar. **Not a pie** past three slices |
| Where is this value against a target? | Bullet or a labelled gauge |
| What is the trend, in a table cell? | Sparkline, no axes |
| How is a resource utilised right now? | Meter with a threshold marker |

Sorting a bar chart by value rather than by label is the single cheapest improvement most
panel charts can get.

## Colour

- **Semantic first.** If a series means "failed", it is the danger token — not series-colour
  number three. Status colour and categorical colour are different systems; never let a
  palette index decide meaning.
- Categorical series come from an ordered palette derived from the token layer, capped at
  about six. Past that, the reader is matching swatches instead of reading.
- Sequential and diverging scales are for magnitude, and a diverging scale needs a real
  midpoint that means something.
- Never encode by colour alone — a line gets a direct label, a threshold gets a marker.
- Verify both themes. A palette tuned on white usually loses its low end on dark.

## Axes and scale

- **Bars start at zero.** Always. A truncated bar axis misrepresents the ratio, which is the
  only thing a bar communicates.
- Lines may use a non-zero baseline when the variation is the subject — say so on the axis.
- Label the unit once, on the axis, not on every tick.
- Ticks are readable, sparse and never rotated to 45°. If labels do not fit, the chart is the
  wrong form or too small.
- Time axes state their timezone when it could be misread.

## A bar's cap is not one of the panel's corner roles

The panel has four corner roles — `mark` 2px, `control` 6px, `panel` 8px, `surface` 12px
— and a bar's rounded top joins none of them. The reason is geometry rather than taste, and it
is worth stating because a radius audit will otherwise re-open it every time:

> **A role is a constant; a bar's width is an outcome of the layout.** Measured on the
> dashboard, a bar is **14.6px** wide, so a semicircular cap is `r = 7.3` and `panel` and
> `surface` cannot be drawn on it at all. The width follows
> `0.39 × (plot width / categories) − 4`, so on a 320px card the same bar is about 5px across,
> where every one of the four is at or past the semicircle. A cap that is a full round at one
> viewport and a hint at another is not a corner language.

So the number lives in `BAR_CORNER` in `src/lib/charts/palette.ts`, with the argument beside
it, and `tests/charts/bar-corner.test.ts` refuses a literal written next to it. It is
deliberately **not** resolved from a `--radius-*` token: a custom property computes to its
specified value, so a chart would convert `.375rem` against the root font size on every render
to reach a number that is not the right one anyway.

Two things go with it. `borderRadiusApplication` caps the **end**, never the axis end — a round
corner at the baseline lifts the bar off the zero the section above insists on. And **no
scanner can see any of this**: ApexCharts draws the cap into an SVG path, not as a CSS
`border-radius`, so `check-radius.mjs` and every browser census are blind to it. That is the
same shape as the ApexCharts tooltip corner and FullCalendar's event corner, and it is why this
one is held by a test instead.

## Legends and tooltips

- Prefer **direct labels** on the series over a legend; a legend makes the eye travel.
- Tooltips give the exact value, the unit and the point's label. They follow the cursor
  without covering the point.
- Tooltip content is keyboard-reachable, or the chart carries an accessible table alternative.

## Small things done right

- Gridlines are faint and horizontal only.
- Sparklines get no axes, no grid, and an emphasised endpoint — that is the whole point.
- Numbers use `tabular-nums`.
- Empty and loading are chart-shaped, not a spinner in a rectangle.
- `prefers-reduced-motion` disables entry animations and count-ups.

## Accessibility

A chart is not readable by a screen reader. Every chart therefore has either a concise text
summary or a linked data table. This is not optional at enterprise level — it is the most
common finding in a real audit.

## Related

- What to plot and how fresh it is: `analytics`. Tokens: `design-system`. Load cost:
  `performance-budget`.
