---
name: ux
description: UX for a back-office — task-first IA, the queue model, every-state design, destructive-action discipline, and the 2026 panel patterns the backend already supports. Use when designing a flow or reviewing whether a screen is usable.
---

# UX

## The panel opens on work, not on a menu

Operators do not browse; they clear queues. A dashboard that shows "welcome" has wasted the
most valuable screen in the product. It should show **what is waiting for this person**,
filtered by their capability — the backend already filters the widget catalogue and the
navigation tree by capability, so the machinery exists.

Organise information around **what an operator does** (review, fulfil, configure), not around
the backend's table names.

## Every state is designed

Loading, empty, error, success, and — for anything batched — **partial**.

- **Loading** is a skeleton shaped like the content, per region. One slow widget must not
  hold the rest of the page.
- **Empty carries the next action.** An empty list is a place to put the button that fills
  it.
- **Empty ≠ zero.** "No orders yet" and "0 orders this week" are different facts. Conflating
  them makes a working system look broken.
- **Error** shows the server's message, offers a retry, and shows `requestId` when there is
  one so the user can quote it to support.
- **Partial** shows per-record results. Quarkino's `POST /admin/bulk/{resource}` returns
  exactly that; collapsing it to "3 of 10 failed" throws away the answer to "which three".

## The patterns the backend already supports

Do not invent these; they exist server-side and are waiting to be rendered.

- **Command palette (Ctrl/Cmd-K)** over global admin search. The header already shows the
  shortcut hint and does nothing — that is a promise the panel currently breaks.
- **Saved views** — filter and column presets, private / shared / default.
- **Bulk actions** with partial-success feedback, and a dry-run affordance where the action
  is expensive or irreversible.
- **A decision queue** — `DecisionQueue`, one item at a time, where bulk actions are
  one action over many. Two queues have this shape: Quarkino's moderation of posts and of profiles. Submissions and the
  order workflow look like queues and are not. The outcomes are declared, because moderation
  has three, and so is which of them needs a reason, because no spec requires one. The queue
  moves on while a decision is sent, and *skip* is counted as *not decided*, never as a refusal.
- **Audit timeline** on any record that changes state, showing who and when.
- **Capability-filtered navigation** with live badges — the sidebar tells you where work is.
- **Saveable dashboard layout** — the arrangement is per-admin and persists.

## Destructive actions

The rule the panel needs, from its audit trails:

> Every manual intervention is attributable, and the consequential ones require a reason.

- A destructive confirm names **what** will be affected and **how many**. "Delete 47 records"
  beats "Are you sure?".
- Where the backend supports a reason field, it is a first-class part of the form — not an
  afterthought bolted onto a confirmation dialog.
- Prefer reversible. An undo toast for 10 seconds is better UX and better engineering than a
  modal asking permission.
- Type-to-confirm is reserved for genuinely unrecoverable actions. Using it everywhere trains
  people to type without reading.

## Forms

- Long forms save progress or warn before navigation. Losing a half-filled form is the single
  most resented thing a panel does.
- Validate on blur, not on every keystroke; show the error next to the field.
- One primary action per screen, and it says what it does — "Publish", not "Submit".

## Copy

Active voice, operator's vocabulary, consistent verbs through a flow. If the button says
"Publish", the toast says "Published" and the audit entry says "Published" — three different
words for one act is how a panel becomes untrustworthy.

The Persian half (register, glossary, orthography) is `i18n`'s *Persian voice*, and a test
holds the parts of it a pattern can reach.

## Review checklist

- Can the operator reach the goal in the fewest steps? Is the primary action obvious?
- Are destructive actions guarded, attributable and reversible where possible?
- Does every state tell the user what to do next?
- Does it work keyboard-only, in both themes and both directions?

## Related

- Numbers and dashboards: `analytics`. Visual execution: `ui`. Keyboard specifics: `a11y-rtl`.
- Which indicator each waiting state takes: `loading-and-feedback`.
- When a screen needs a tour, a panel or a hint: `help-and-onboarding`.
