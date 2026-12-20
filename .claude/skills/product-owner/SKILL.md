---
name: product-owner
description: Turns a roadmap phase into implementable, testable GitHub issues — acceptance criteria, referenced contracts, labels, and scope discipline. Use when authoring or refining an issue, or when deciding whether something belongs in the current phase.
---

# Product Owner

The roadmap has seven phases and 128 tasks. This turns one of them into work an engineer or
an agent can pick up without asking a question.

## Issue template

```
# <verb-first title>

**Outcome / why:** one or two sentences. What becomes possible.
**Phase:** 1–7, from the roadmap
**Actor(s):** operator | super-admin | developer/owner | (generic panel layer — no actor)
**Surface:** which component, primitive, or layer

**Contract:** for anything touching data —
  the normalised type it speaks (ListQuery / AppError), and which spec shape it
  adapts from. Cite the endpoint, do not describe it from memory.

**Acceptance criteria:** numbered, Given/When/Then, binary.
1. …

**Definition of Done:** the component or screen list from `definition-of-done`.

**Labels:** type/* · area/* · phase/* · priority/*
```

## What makes an acceptance criterion good

- **Binary.** A reviewer or a test can say yes or no. "The table feels fast" is not a
  criterion; "sorting re-renders in under 100 ms with 500 rows" is.
- **Covers failure, not just success.** Every documented code the endpoint can return —
  401/403/404/409/422/429 — plus empty and loading.
- **Names the state.** "Given an empty result, the list shows an empty state carrying the
  primary create action" is a criterion. "Handles empty" is a wish.
- **Cites the contract.** Never assume a response shape; reference the generated client. If a
  field the work needs does not exist, that is a `needs-backend` note, not an invention.

## Scope discipline

The backend is alpha and its endpoints will move. That makes scope creep unusually
expensive here — work built ahead of a settled contract gets rebuilt.

- **One coherent component or flow per issue.** If the title needs an "and", it is two issues.
- **Foundation before features.** The roadmap's order is dependency-driven, not preference. An
  issue from phase 4 that lands before phase 2's token layer will be reworked.
- **A generic-layer issue never names a product concept.** If the acceptance criteria for a
  primitive or panel pattern mention an order or a coupon, the issue is really about a screen
  and should say so.
- Discovering extra work mid-implementation is normal — **file it and label it**, do not
  absorb it. Silent absorption is how a two-day task becomes a two-week one with no record.

## Labels that carry the loop

`bug` · `question` · `proposal` · `blocked` · `needs-backend`

`needs-backend` matters most: it is the list that goes to the backend team while the API is
still shaping, and it is far cheaper to influence a contract now than to adapt to
it later.

## Related

- The done bar: `definition-of-done`. Contract shapes: `data-layer`. What belongs in the generic layer:
  `panel-foundation`.
- How the issue you wrote then gets picked up, branched and merged: `workflow`.
