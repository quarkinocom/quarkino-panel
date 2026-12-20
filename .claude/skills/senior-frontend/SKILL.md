---
name: senior-frontend
description: Engineering standards for this Next.js 16 / React 19 / Tailwind v4 base — app structure, server vs client boundary, state, effects, and the rules that keep a forkable base clean. Use whenever writing or reviewing code here.
---

# Senior Frontend

## Stack

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript 5.9 strict · Tailwind v4.
Node ≥ 24 — launch through `scripts/dev.sh` / `scripts/with-node.sh`, never bare `npm`
(Turbopack spawns a PostCSS helper process off `PATH` and dies with a misleading panic under
an older Node).

## Structure

```
src/components/ui/       primitives, one canonical file each
src/components/          composed, still product-agnostic
src/config/              brand, fallbacks — the fork's edit surface
src/context/             cross-cutting providers
src/hooks/               shared behaviour
src/lib/                 adapters, formatters, the typed client
src/demo/                showcase only; forks delete it wholesale
```

`src/demo/` has one rule: **nothing outside it may import from it.** The dependency arrow
never reverses.

## Server vs client

Default to a Server Component. Add `"use client"` only for state, effects, browser APIs or
event handlers — and add it as **low in the tree as possible**. The template we forked had 40
of 101 files marked client, many needlessly; do not inherit that habit.

A page that is a Server Component with three small client islands beats a page that is one
big client component.

## Effects

React 19's compiler lints this and it is not decoration.

- **Never `setState` inside an effect to mirror props or route.** Derive during render. The
  sidebar's open submenu is the worked example: it is computed from `pathname` with a click
  override, not written back from an effect.
- Effects are for synchronising with **external** systems: the DOM, a subscription, storage.
- A derived object has a fresh identity every render. Effects key off a **stable primitive**
  — this exact mistake produced an infinite render loop here once already.
- Do not add manual `useMemo`/`useCallback` the compiler can do better; add them when
  something external needs a stable identity.

## Data

See `data-layer` for the contract. In code:

- Types come from the generated client. Never hand-write a response shape.
- Server state lives in TanStack Query; component state is for UI only.
- Every request path renders loading, empty and error. There is no fourth option called
  "assume it worked".

## RBAC

The backend gates by capability. Hide what the capability forbids **and** rely on the server
to enforce it. Client-side hiding is UX; it is not security. Never treat a hidden control as
an access decision.

## TypeScript

- `strict`, and **no `any`**. `unknown` plus a narrow is the answer.
- Types describe reality, not wishes: if a field is optional in the spec, it is optional here.
- Exported component props are named `<Component>Props` and exported alongside.

## Quality gate

`npm run lint`, `npm run typecheck` and `npm run build` all clean before anything is called
done. Tests per `testing`.

## Related

- What "done" means: `definition-of-done`. Component mechanics: `component-standards`.
