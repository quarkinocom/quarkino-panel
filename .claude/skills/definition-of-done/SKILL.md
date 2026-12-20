---
name: definition-of-done
description: The bar a piece of work must clear before it is called finished — separately for a component, a screen, and a skill or doc change. Use at the end of any task, and when judging whether to close an issue.
---

# Definition of Done

"Done" is not "it renders". Three different bars, depending on what was built.

## A component is done when

1. **It handles all five states** — loading, empty, error, success, partial — and empty is
   distinct from zero.
2. **Props pass through and the ref forwards.** It extends its underlying element's props.
3. **Behaviour comes from a primitive, not from hand-rolled listeners** where a primitive
   exists — focus trap, roving tabindex, collision-aware positioning.
4. **It is keyboard-operable**, focus is visible, and focus returns to the trigger after a
   layer closes.
5. **It carries no literal values** — no hex, no arbitrary Tailwind value.
6. **It works in both themes and both directions**, using logical properties only.
7. **It has a catalogue entry** — an object in `src/catalog/meta.ts` and a renderer in
   `src/catalog/render.tsx`, showing every variant and every state per `component-catalog`.
   This one is now enforced: `npm run lint` fails if a file in `src/components/ui/` has no
   entry, so it cannot be the item that quietly gets skipped.
8. **It has tests** at the right layer: unit for logic, component for states and interaction.
9. **It contains no product vocabulary** — it could drop into any other screen unchanged.
10. **Lint, typecheck and build are clean**, and the page was opened and the console read.

## A screen is done when

Everything above for its parts, plus:

1. Every documented failure code is handled and shows the server message plus `requestId`.
2. RBAC verified on both sides — hidden client-side, blocked server-side.
3. Filters, sort and pagination go through the adapter, never a hardcoded query shape.
4. An interrupted flow does not lose work.
5. Copy is consistent through the flow, and formatted values go through the formatter.
6. The relevant personas from `personas` were named and their concerns resolved or tracked.
7. It was walked keyboard-only, in both themes, with the console open.

## A skill or doc change is done when

1. It states a **rule**, not a preference — someone can be shown to have violated it.
2. Its claims are **checked against the source**, not remembered. Endpoint names, counts and
   contract shapes come from the specs.
3. It links the related skills, and they link back where it matters.
4. It contains no product vocabulary unless it is a fork-level skill.
5. `MEMORY.md` and `CLAUDE.md` still describe reality after the change.

## The three questions that override the checklists

- **Would I be comfortable if someone building the next screen reused this exactly as it is?**
- **Did I verify this, or do I believe it?**
- **If this is wrong, how would anyone find out?**

If the answer to the last one is "in production, from a user", it is not done.

## Deferring

Deferring an item is allowed. Deferring it **silently** is not. An unmet criterion becomes a
tracked note with a reason, not an omission nobody wrote down.

## Related

- The manual gate: `qa-qc`. The lenses: `personas`. Issue shape: `product-owner`.
- The engineering rules criteria 2–5 are checking: `senior-frontend`.
- Where this checklist is applied in the pull request: `workflow`.
