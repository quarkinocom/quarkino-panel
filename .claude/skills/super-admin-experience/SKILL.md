---
name: super-admin-experience
description: The two elevated tiers — super-admin and developer/owner — and the boundary between them. Use when designing settings, feature toggles, role and capability management, locale activation, or anything gated above ordinary admin.
---

# Super-Admin & Developer Experience

Two tiers above the everyday operator, and a boundary between them that the base must be able
to express.

## The tiers

**Super-admin** — runs the installation. Roles and capabilities, feature toggles, settings
groups, branding, org-wide configuration.

**Developer / Owner** — the install-time tier, above super-admin. Owns things that change what
the installation *is*: locale activation, root provisioning, tier-level configuration.

The rule that matters:

> A super-admin must not merely be blocked from developer-tier controls — they must not
> **see** them, and must not be able to discover them by reading the bundle.

That makes tier gating a **route and data** concern, not a client flag. The screen does not
exist for that user; it is not a disabled button.

And the mirror of it: this tier may be withheld entirely on some installations. Developer-tier
screens must **degrade cleanly** when nobody has the tier — no broken navigation, no empty
section implying something is missing.

## What these tiers do

**Feature toggles.** Quarkino's `admin-features` is an opt-out model with dependency guards.
Consequences the panel must handle:
- Disabling a feature makes its screens and navigation entries **vanish** — the backend 404s
  the routes. Navigation is server-driven; do not keep a local copy that outlives the toggle.
- A dependency conflict returns a 409 **with a reason**. Surface the reason, not "failed".
  "Cannot disable Media: Content and UGC depend on it" is the whole value of that response.

**Roles and capabilities.** Assigning a capability ripples through navigation and action
visibility for every affected user. The change must be visibly consequential — show what a
role will be able to do, not just a grid of checkboxes.

**Settings groups.** Typed editors rendered from field metadata (see `schema-forms`).
Which group each tier may edit is itself server-supplied.

**Locale activation (developer only).** Adding a language is a config action, not a deploy.
The panel must treat the active locale set as runtime data — see `i18n`.

**White-label branding.** Logo, colours, favicon edited here flow to every surface through
the config endpoint — see `design-system`.

## What the base provides

The base has no tiers of its own. What it must provide is the **machinery**: a capability-aware
navigation registry, route-level gating that a fork wires to its own tier model, and a
`PermissionMatrix` primitive that does not assume a particular role taxonomy.

A fork defines its tiers. The base must not name them.

## Review checklist

- Can a super-admin see, or discover, a developer-only control? (Must be no.)
- Does a developer-tier screen degrade cleanly where the tier is withheld?
- When a feature is toggled off, does its navigation entry actually disappear?
- Is the backend's conflict reason shown verbatim, or swallowed into a generic error?
- Is anything gated by a client-side flag that the server does not also enforce?

## Related

- Enforcement boundary: `security-review`. Settings rendering: `schema-forms`. Branding:
  `design-system`.
