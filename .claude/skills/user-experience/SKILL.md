---
name: user-experience
description: The end user's viewpoint as served through this panel — the person whose account, order, case or deployment an operator is acting on. Use when designing any screen where an admin action has a consequence outside the panel.
---

# End-User Experience (as served through the panel)

Nobody in this repo builds a screen for the end user. Every screen here is built for someone
acting **on** them. That is exactly why this lens is needed: the affected person is not in the
room, has no way to object, and often will not know an action happened until it has.

Quarkino has real accounts, addresses, orders, cases (پرونده) and user-generated content.

## What the panel owes them

**Enough context for the operator to be fair.** A moderation screen that shows a flagged
comment with no thread around it produces bad decisions. A refund screen that hides the order
history produces bad decisions. If the operator has to guess, the design failed the person
being judged.

**An honest record.** Whatever the operator did should be attributable and findable later —
because the affected person will ask, and "we don't know who changed this" is not an answer a
company can give.

**A reason that survives.** Where a rejection or suspension carries a reason, that reason is
usually shown to the person. Design the field knowing it will be read by the person it is
about — a free-text box with no guidance produces "no" as a rejection reason, and that becomes
the company's voice.

**Correct consequence sequencing.** If an action triggers a notification to the person, the
operator must know that before they click. An operator who accidentally emails 400 people
learned about the notification too late.

## The asymmetry to design against

The operator sees a row. The person sees their livelihood, their order, or their production
environment. The interface should carry a little of that weight where the stakes are real:

- Destructive and irreversible actions name the person or resource, not the id.
- Bulk actions on people show **who**, not just a count. "Suspend 47 users" without a list is
  an action taken blind.
- Anything that sends a message shows what will be sent, to whom, before it sends.

## What this is not

This is not a reason to slow the panel down. `operator-experience` is right that friction on a
routine action costs real hours. The two lenses meet at a simple test:

> **Friction should be proportional to the consequence for the person on the other side** —
> not to the consequence for the system.

Restarting a stateless worker: no friction. Deleting a customer's data: friction.

## Review question

> If the person affected by this action read the screen that caused it, would they think it
> was taken carefully?

## Related

- The counterweight: `operator-experience`. Attribution and reason fields: `ux`.
