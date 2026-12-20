---
name: ui
description: Visual craft — layout, spacing, density, typography, colour application, motion and polish on Tailwind v4. Use when building or reviewing how a screen looks.
---

# UI

`design-system` defines the tokens. This is how they get used.

## Density is the defining choice

A consumer app optimises for calm. An admin panel optimises for **how much a working
operator can see and act on without scrolling**. Those pull in opposite directions, and the
panel should win.

- Table rows are compact by default. Generous padding on a 200-row list is hostile.
- Reserve breathing room for the things that carry meaning: page headers, empty states,
  destructive confirmations.
- Offer a density toggle only if operators ask. Do not ship two of everything on spec.

## Layout

- Space with flex/grid `gap`, never per-child margins that collapse or double.
- One page shell: header, optional toolbar, content. Every screen uses it, so operators stop
  re-learning where things are.
- Wide content — tables, code, diagrams — scrolls inside its own container. **The page body
  never scrolls horizontally.**
- Max content width applies to prose, not to tables. A table that has room should use it.

## Typography

- One type scale, from the token layer. A component never carries `text-[13px]`.
- Numbers use `tabular-nums` everywhere they line up or refresh — table cells, metric cards,
  log timestamps. Digits that jitter on refresh read as instability.
- Truncate with intent: a cell truncates and shows the full value in a tooltip; it does not
  wrap to three lines and shove the row height around.

## Colour

- Semantic tokens only. If it needs a colour that is not there, the semantic layer is
  incomplete — add the token.
- **Status colour is a separate axis from the brand accent.** Success/warning/danger are not
  brand hues, and the brand accent is not a status.
- Colour never carries meaning alone — pair with a label, an icon or a shape. This is not
  only accessibility; a printed or screenshotted table loses colour entirely.
- Depth comes from **borders**, not shadow, on dense surfaces. Shadow is for things that
  genuinely float: dialogs, popovers, dropdowns.

## Motion

- Fast and functional: 120–200 ms for state changes, ease-out.
- Animate what helps orientation — a drawer sliding from the edge it belongs to, a row
  fading as it is removed. Do not animate numbers counting up; an operator is reading them.
- Everything respects `prefers-reduced-motion`.
- Never animate a layout property (`width`, `height`, `top`) where `transform` will do.

## Polish checklist

Before a screen is done:

- Does it hold at 1280 and at 1920? Does the sidebar collapsed state still work?
- Both themes, side by side — is anything invisible or shouting in dark?
- Do focus rings survive on every background they land on?
- Are the loading skeletons shaped like the content, or are they grey rectangles?
- Is any spacing value arbitrary rather than from the scale?

## Related

- Tokens: `design-system`. Flow and IA: `ux`. Anti-generic direction: `interface-design`.
- Breakpoints and the mobile shell: `responsive`.
