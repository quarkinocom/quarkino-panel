---
name: help-and-onboarding
description: In-product guidance — multi-step tours, per-screen help panels and inline hints; their content model, dismissal rules, translation and accessibility. Use when a screen needs explaining, and before writing any explanatory text into a component.
---

# Help & Onboarding

Quarkino is complex enough that an operator's first encounter with a screen benefits from
guidance. Without a mechanism, that guidance becomes hardcoded English strings sprinkled through
components — untranslatable, unmaintainable, and impossible to turn off.

## Three affordances, three jobs

| | Use when | Do not use when |
|---|---|---|
| **Tour** — coach marks stepping over real UI | A screen's *workflow* is not obvious: which order, which control leads where | The screen has one control and one outcome |
| **Help panel** — persistent per-screen reference | An operator returns needing facts: what a status means, what a field accepts | The answer belongs on the screen itself |
| **Inline hint** — attached to one control | A single field needs a format, a constraint or a consequence explained | The label could just be clearer |

A tour explains a **sequence**. A panel is a **reference**. A hint is about **one thing**.
Reaching for a tour when a hint would do trains people to skip tours.

## Guidance is data, not markup

**Never write explanatory copy inline in a component.** Guidance is authored in a content
module, separately from the UI it describes.

A tour is an ordered list of steps; a step declares:

```
target        string   a stable selector or registered anchor id on the screen
titleKey      string   translation key for the step heading
bodyKey       string   translation key for the step body
placement     enum     preferred side; the runtime flips it if it does not fit
optional      boolean  skip silently if the target is absent for this user
```

Two consequences of the `target` field being a **registered anchor** rather than a raw CSS
selector: a refactor that renames a class does not silently break a tour, and a missing anchor
is detectable rather than producing a coach mark pointing at nothing.

`optional` matters because capability filtering means not every operator sees every control. A
tour step aimed at a button the current user cannot see must skip, not stall.

## How a screen declares it has a tour

A screen registers its tour by id; the mechanism is mounted once at the app shell. Wiring a
tour per page means every page wires it slightly differently, and the fifth one forgets the
dismissal handling.

The same registration carries the help panel's content, so a screen has one place where its
guidance lives.

## Dismissal

- **Per user, per tour.** One operator finishing a tour must not dismiss it for everyone.
- **Versioned.** A tour's content has a version; raising it makes the tour eligible to run
  again for people who saw the old one. Without this, a screen can be redesigned and nobody is
  ever told.
- **Always skippable, never blocking.** A tour that must be completed before work can start is
  a modal wearing a costume.
- Dismissal is remembered but reversible — the help panel offers "replay this tour", because
  people dismiss things by reflex and then want them back.

## Translation

Every string comes from the translation files, like all other user-facing text (`i18n`).

- Tours run in both locales; neither is the source of truth for the other.
- **Step positioning survives direction.** A coach mark placed to the `end` of its target lands
  on the opposite physical side in RTL, and the pointer follows. Placement is logical, never
  physical.
- Step counters use locale digits.
- Text length differs substantially between Persian and English; a step box sized to fit
  English will clip. Size to content with a sensible maximum.

## Accessibility

A tour that traps a keyboard user is worse than no tour.

- Fully keyboard-operable: next, back, skip and close all reachable, with Escape exiting.
- **Focus moves deliberately** to each step's content, and returns to where the user was when
  the tour ends or is skipped.
- Each step is announced when it appears; the step position ("2 of 5") is part of the
  announcement, not only drawn.
- The highlighted target is described, not merely outlined — a spotlight means nothing to a
  screen reader.
- Reduced motion removes the movement between steps; the steps still change.
- A hint is reachable by keyboard, not hover-only. Below the mobile breakpoint there is no
  hover at all (`responsive`).

## Where the content comes from

**The backend serves no tour or onboarding configuration.** Verified against the spec.

So guidance is **authored locally** in the content module. The model should not preclude a
future endpoint — the step shape above is serialisable — but do not build for one that does not
exist, and do not describe the local authoring as a temporary measure.

## The rule that matters most

> **A tour is not a fix for a confusing screen.**

If a screen needs a five-step tour to be usable, the tour is documenting a design problem
rather than solving it. Fix the information architecture; then a two-step tour points out the
one genuinely non-obvious thing.

Guidance that apologises for the interface — "click the small icon in the corner to reveal
the filters" — is a bug report written in the wrong place.

## Review checklist

- Is this a tour, a panel or a hint by the table above, or a tour because a tour was easiest?
- Is any explanatory copy inline in a component rather than in the content module?
- Does every step target a registered anchor, and is a missing anchor detected?
- Do capability-hidden steps skip rather than stall?
- Keyboard-only, both locales, both directions, reduced motion — all four checked?
- Can a dismissed tour be replayed?
- Is this tour compensating for a screen that should be clearer?

## Related

- Strings and locale: `i18n`. Direction and announcement: `a11y-rtl`.
- Whether the screen needs help at all: `ux`. Who is reading it: `operator-experience`.
- Where a hint sits relative to a control: `component-standards`, `component-catalog`.
