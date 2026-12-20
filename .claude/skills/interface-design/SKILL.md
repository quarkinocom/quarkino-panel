---
name: interface-design
description: How this panel avoids reading as a generic admin template — stating an intent, choosing a signature element, and the craft checks that catch a default before anyone else sees it. Use at the start of any new screen or surface, and as the last gate before it ships.
---

# Interface Design

The base started as a free template. Left alone, it will keep looking like one. This skill
exists because "enterprise-grade" is a claim the interface either supports or contradicts
within two seconds of loading.

## The problem with defaults

An admin panel assembled from defaults is recognisable at a glance: a sidebar of grey icons,
four metric cards in a row, a bar chart labelled "Monthly Sales", rounded white cards on a
light grey field, an accent used everywhere and meaning nothing. It is not ugly. It is
**anonymous** — and anonymous reads as unconsidered, which reads as unreliable.

The demo dashboard currently in `src/demo/dashboard/` is a perfect example. Study it as the
thing to move away from, not as the target.

## Before building a screen: state the intent

One sentence, written down, before any markup:

> *This screen exists so that a [role] can [do the thing] without [the current pain].*

If the sentence needs an "and also", it is two screens. If it cannot be written, the screen
has no purpose yet and building it will produce a table of everything.

## Choose a signature element per surface

One thing that could only belong to this product, executed properly, with everything around
it kept quiet. Not five things.

Quarkino's signature is its real subject: *a record moving through stages* — draft to
published, cart to fulfilled, case opened to resolved. Making that progression legible is
more characteristic than a revenue tile.

The generic layer cannot implement it — it has no domain. What it **can** do is make sure
the primitives are expressive enough that a screen can build its signature without fighting
them: a status component that shows a machine, not just a colour; a table that can carry a
sparkline or a severity stripe in a cell.

## The craft checks

Run these before a screen is called finished. Each one catches a specific default.

1. **Is the accent doing work?** If the brand colour appears on more than a few elements, it
   has stopped meaning "act here" and become decoration.
2. **Does the hierarchy survive a squint?** Blur the screen. The most important thing should
   still be the most prominent. Usually it is not, because everything is a card of equal weight.
3. **Is every card earning its border?** Grouping is meaning. A card around a single number is
   a box, not a group.
4. **Would a domain expert recognise their work?** A fulfilment operator should see their
   pipeline, not a generic list. This is the check that separates a real panel from a CRUD
   skin over tables.
5. **Is anything here because the template had it?** The metric row, the calendar, the world
   map. Each one has to justify itself against this product or go.
6. **Does the empty state have a point of view?** Empty states are where generic panels give
   up entirely, and where a product's voice is cheapest to establish.

## What restraint looks like

Boldness is spent in **one** place per surface. Everything else gets quieter to pay for it.
A panel with three competing focal points has none — and an operator who looks at it eight
hours a day will resent all three.

Density, honesty about state, and fast feedback are what make an operator trust a panel.
Decoration is not. When in doubt, remove.

## Related

- Executing the look: `ui`. Flow and states: `ux`. Tokens: `design-system`.
