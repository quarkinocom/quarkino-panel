---
name: loading-and-feedback
description: Which busy indicator to use where — the route progress bar, section skeletons, inline refresh, pending actions and toasts — plus the timing thresholds that stop them flickering. Use when anything on screen waits, updates, or reports that something happened.
---

# Loading & Feedback

There are four different "we are busy" situations in this panel and they need four different
answers. One spinner for all of them makes the panel feel slower than it is; none makes it look
broken.

## The decision table

| Situation | Indicator | Where | Key rule |
|---|---|---|---|
| Navigating to another page | **Route progress bar** | Thin bar at the top of the viewport | Never blocks; the old page stays until the new one is ready |
| A region loading for the first time | **Skeleton** | In place of the content | Shaped like the content, per region |
| A value refreshing in place | **Inline indicator** | Beside the value | **The stale value stays visible** |
| An action in flight | **Pending state** | In the control that started it | The control is disabled for the duration |
| An action finished | **Toast** | Toast layer | Says what happened, not "Success" |
| An optimistic update | **Nothing, then reconcile** | — | Show the result immediately; roll back visibly if the server disagrees |

If a situation does not fit a row, that is worth a conversation, not a new spinner.

## Route progress bar

Navigation between pages. A thin indeterminate bar at the top of the viewport, above every
other layer (`--z-progress`).

- Appears only if navigation exceeds the delay threshold — most navigations in this panel are
  instant and a bar that flashes on every click is noise.
- Completes when the destination is interactive, not when the request returns.
- Never blocks interaction and never dims the page. The current page stays usable until the
  next one replaces it.

## Section loading — skeletons

First load of a region. A skeleton **shaped like the content**: the right number of table rows,
the right card layout, the right line lengths for text.

A grey rectangle where a table will be tells the user nothing except that something is missing.
A skeleton with eight rows and five columns tells them what is coming and stops the layout
jumping when it arrives.

- **Per region, never per page.** One slow region must not hold the rest of the screen. This is
  the same rule `analytics` states for dashboard widgets, and it applies everywhere.
- Skeletons occupy the same space as the real content, so nothing shifts on arrival.
- Next.js `loading.tsx` handles route-segment loading; use it rather than hand-rolling a
  boundary. None exist yet.

## Inline refresh

A value already on screen is updating — a metric re-querying, a list polling, a count changing.

> **The stale value stays visible.** Replacing it with a spinner destroys the information the
> user came for and makes a working panel feel like a broken one.

A small indicator sits beside the value. When the new value arrives it replaces the old one; if
the change matters, the moment of change may be marked, briefly and subtly.

## Pending actions

A submitted action. The control that started it shows the pending state and is **disabled for
the duration** — a double click must not double-post.

- The label may change to the present participle ("Saving…") or stay put with an indicator; pick
  one and use it everywhere.
- Width does not jump when the label changes.
- On completion, a toast says what happened. On failure, the form keeps the user's input.

## Toasts

The toast reports the outcome. It reuses the four semantic variants the Alert already has:
success, error, warning, info.

- **Say what happened.** "Published" beats "Success". `ux` requires verbs to stay consistent
  through a flow: if the button says Publish, the toast says Published.
- An error toast carries the normalised message and, where present, the `requestId`.
- Where an action is reversible, the toast carries **undo** — better UX and better engineering
  than a confirmation dialog asking permission first.
- Toasts stack, they do not queue behind each other, and they never cover the control that
  produced them.

## Timing — the anti-flash rules

Two thresholds, applied to every indicator:

- **Show after 200 ms.** Below that, show nothing. A flash of a skeleton on a 40 ms response is
  worse than no indicator at all.
- **Once shown, stay for at least 400 ms.** An indicator that appears and vanishes within a
  frame reads as a glitch.

The combination means a fast response is silent and a slow one is honestly reported. Never
apply the minimum duration to something that was never shown — that would make fast responses
slower on purpose.

## Accessibility

Busy state must be **announced, not only drawn**.

- The region that is loading carries `aria-busy` while it is. Nothing in the repo sets it today.
- Completion is announced through a live region — politely, so it does not interrupt.
- **No indicator steals focus.** A toast appearing must not move the keyboard, and a skeleton
  resolving must not drop focus to the top of the page.
- A toast carrying an action is reachable by keyboard, and its timeout pauses on focus or hover
  — otherwise the undo disappears before a keyboard user reaches it.
- Errors are announced assertively; successes politely.

## Reduced motion

`prefers-reduced-motion` is handled nowhere in this repo today. Every indicator must respect it:

- The progress bar stops animating and becomes a static presence.
- Skeleton shimmer stops; the placeholder stays.
- Spinners reduce to a static or stepped state rather than continuous rotation.
- Toasts appear without sliding.

The information is preserved; only the motion goes.

## Review checklist

- Does each waiting situation on this screen use the row the table says?
- Does a fast response show nothing at all?
- Does a refreshing value keep its old value visible?
- Is `aria-busy` set, and is completion announced without stealing focus?
- Does the toast say what happened, in the same verb the button used?
- Does everything still make sense with reduced motion on?
- Do skeletons occupy the same space as the content, so nothing shifts?

## Related

- The states contract this gives visual form to: `component-standards`.
- Flow-level rules for feedback and destructive actions: `ux`.
- Announcement and focus rules in general: `a11y-rtl`. Layering: `window-manager`.
- Per-widget loading on the dashboard: `analytics`.
