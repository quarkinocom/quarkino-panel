---
name: personas
description: The review lenses used to design and check any non-trivial change in this base. Use when designing a feature, reviewing a diff, or deciding whether something is done — run it through each relevant lens first. Always apply Security and Accessibility.
---

# Personas — review lenses

For any non-trivial change, note which lenses it touches and address each before Definition
of Done. **Always apply 🔒 Security and ♿ Accessibility** — those two are never "not
applicable" in a panel with this much privilege.

## 🔒 Security — always
Client RBAC is UX, server RBAC is security. Token handling, one-shot WebSocket tokens, XSS
surfaces (`RICHTEXT`, `URL` fields, server-supplied labels), PII in logs and error `details`.
**Ask:** what is the blast radius if this control is wrong, and does the server still stop it?
→ `security-review`

## ♿ Accessibility — always
Keyboard-only operation, focus order and return, accessible names, live regions, contrast in
both themes, logical properties so it survives both directions.
**Ask:** can an operator who never touches a mouse finish this task? → `a11y-rtl`

## 🧱 Layer integrity
Does this belong in the generic panel layer at all, or has product vocabulary leaked in? Could
this file drop into another screen unchanged?
**Ask:** does this keep the panel layer generic, or leak product into it? → `panel-foundation`

## 🔌 Contract
Does it go through the adapter? Are types generated rather than hand-written? Are all
documented failure codes handled? Is the error normalised before it reaches a screen?
**Ask:** what happens when the backend changes this shape next week? → `data-layer`

## 🎨 Craft
Tokens not literals, states not just the happy path, density appropriate to a working panel,
accent spent in one place.
**Ask:** would this read as a default template to someone who sees it cold? → `ui`,
`interface-design`

## 🧭 Operator
Queue over browse, keyboard-first, attributable and reversible destructive actions,
every state designed.
**Ask:** does this serve someone doing this eight hours a day? → `operator-experience`, `ux`

## 👤 End user
Someone real is on the other side of this action — an account suspended, a case rejected, a
deployment rolled back.
**Ask:** what does the person affected experience, and is the operator given enough to be fair
to them? → `user-experience`

## 🧪 Quality
Which layer tests this — unit, component, contract, E2E? Is there a regression test if this
was a bug? Are the fixtures covering failure, not just success?
**Ask:** is every stated behaviour proven, and by which test? → `testing`, `qa-qc`

## ⚡ Performance
Bundle cost of any new dependency, server-side paging, virtualisation, buffer caps on
streams, memoised rows with stable props.
**Ask:** what does this cost on the hundredth interaction of the day? → `performance-budget`

## 📊 Product
Is this the right thing now? Does it advance the current phase, or widen scope?
**Ask:** does the roadmap say to build this yet? → `product-owner`

## How to use

1. Name the lenses this change touches.
2. Write down each one's concern.
3. Resolve it, or defer it with a tracked note — deferring is a decision, not an omission.
4. The change is not review-complete until every named lens is satisfied.

## Related

- The bar these lenses feed into: `definition-of-done`. The manual gate: `qa-qc`.
- Engineering rules the Craft and Contract lenses assume: `senior-frontend`.
