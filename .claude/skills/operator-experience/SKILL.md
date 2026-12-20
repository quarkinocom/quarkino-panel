---
name: operator-experience
description: The everyday operator viewpoint — the person who keeps this panel open all day and clears queues in it. Use when designing or reviewing any working screen, and to sanity-check whether a flow serves someone doing it for the hundredth time.
---

# Operator Experience

The default user of everything in this panel. Not an admin who visits once a month — someone
whose **job** is this panel, eight hours a day.

Quarkino has this person: a back-office operator moderating content, reviewing cases and
fulfilling orders.

## What is true about them

- **They are repeating themselves.** They will perform the same action dozens of times today.
  A flow that is pleasant once and takes four clicks is a flow that costs them an hour a week.
- **They are interrupted.** They will leave a form half-filled and come back after a
  conversation. State that does not survive that is state that loses their work.
- **They know the system better than the designer does.** Do not explain the domain to them;
  give them the controls and get out of the way.
- **They are accountable.** Their actions have consequences for real people and get audited.
  They need to know what an action will do *before* they take it, and to find it afterwards.
- **They will find the fastest path**, including the wrong one. If the fast path is unsafe,
  that is a design failure, not a user error.

## What that demands

**Open on work, not on a menu.** The first screen answers "what needs me?" — capability-
filtered, with counts. The backend already filters navigation and widgets by capability;
render that rather than a generic welcome.

**Keyboard as a first-class path.** Command palette on Ctrl/Cmd-K. Arrow keys through a list.
Enter to open, Escape to close. Shortcuts for the two or three actions they take most. An
operator who has to reach for the mouse to page a table has been slowed down by design.

**Bulk everything they do in bulk.** If they will ever do it to twenty records, it needs
multi-select, a bulk action, and **per-record results** — not one aggregate verdict that
sends them hunting for which three failed.

**Preserve their context.** Filters survive navigation. Saved views exist so they do not
rebuild the same filter each morning. Coming back from a detail page returns them to their
scroll position, not to page 1.

**Make consequence legible.** A confirmation names what is affected and how many. Where a
reason is required, it is part of the form. Where an action is reversible, offer undo instead
of a modal.

**Fail informatively.** An error they can act on names what went wrong, what to try, and
carries the `requestId` so support can find it. "Something went wrong" wastes their time and
ours.

## Anti-patterns

- A wizard for something they do fifty times a day.
- A confirmation dialog on a reversible action — it trains them to click through everything,
  including the one that matters.
- Tooltips carrying information needed to complete a task; they are unreachable in a hurry.
- Re-explaining the domain in helper text on every screen.
- A "success" toast that says nothing about what succeeded.

## Review question

> Would someone on their hundredth pass through this flow today find it fast, predictable,
> and safe to be interrupted in the middle of?

## Related

- Flow patterns: `ux`. Elevated tiers: `super-admin-experience`. The person affected by their
  actions: `user-experience`.
