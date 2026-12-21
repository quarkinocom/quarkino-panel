---
name: component-standards
description: How a component in this repo is built — the shadcn-on-Radix pattern, variant mechanics, the props contract, and the states every component must handle. Use when adding, porting or reviewing any component.
---

# Component Standards

## The decided pattern

Primitives follow **shadcn-on-Radix**: the source lives in this repo (not `node_modules`),
behaviour and ARIA come from Radix, variants from `class-variance-authority`, class merging
from `clsx` + `tailwind-merge`.

This was decided deliberately. The question was never "shadcn or hand-rolled styling" — it
was **who owns the interaction behaviour of ~15 primitives**. The template we forked shipped
zero `aria-*` attributes and zero keyboard handlers across its entire interactive layer, and
the component list ahead (Combobox, TreeView, CommandPalette, ContextMenu, AlertDialog,
Toast) is essentially a list of Radix primitives.

**Radix owns behaviour. We own every pixel.** Porting a component means pasting the existing
Tailwind classes into a Radix-backed body — the visual output does not change.

## What gets ported and what does not

- **Port** anything with real interaction: dialog, dropdown menu, popover, tooltip, tabs,
  combobox/multiselect, switch, checkbox, radio group, accordion, context menu, toast,
  alert dialog, scroll area, slider.
- **Do not port** purely presentational things: `Input`, `Label`, `Badge`, `Avatar`, and the
  native `<select>` — a native select is already accessible and beats any recreation.

Adding a Radix package for something that has no interaction is dependency for its own sake.

## Props contract

Every component:

- **Extends its underlying element's props.** `ButtonProps extends
  React.ComponentPropsWithoutRef<"button">`. A caller must never be blocked from passing
  `type`, `form`, `aria-label` or `data-*`.
- **Forwards its ref.** No exceptions — Radix composition and focus management need it.
- **Takes `className` last** and merges it with `cn()` so a caller can override.
- **Never invents a prop the element already has.** No `isDisabled` next to `disabled`.

Variants are `cva()` definitions colocated with the component and exported, so a consumer can
reuse the variant map without re-deriving class strings.

## The states contract

A component that renders data handles **all five**, or it is not finished:

| State | Rule |
|---|---|
| loading | A skeleton shaped like the content, not a spinner in a void |
| empty | Carries the first action that would fill it |
| error | Shows the normalised `message`, offers a retry, and surfaces `requestId` when present |
| success | The normal case |
| partial | For anything batched — per-record results, never one aggregate verdict |

**Empty is not zero.** "No orders yet" and "0 orders this week" are different facts and must
look different; conflating them makes a working system look broken.

Which indicator each state takes visually — and the timing thresholds that stop them
flickering — is `loading-and-feedback`.

## One canonical file per primitive

`src/components/ui/<name>.tsx` — flat, lower-case, one file per primitive, matching the
shadcn convention.

"One primitive" is not always one exported component. A compound primitive lives in one file:
a menu and its item are meaningless apart, so `dropdown-menu.tsx` exports both. What does not
belong together is two *unrelated* components sharing a directory.

Two tests for whether something belongs in `ui/` at all:

- **Does it take props?** A component that takes none and hardcodes its content is a showcase,
  not a primitive. Three image-grid "components" failed this and moved to `src/demo/`.
- **Does anything use it?** A primitive with no consumers is dead code, not an available
  building block.

**A primitive imports a package, another primitive, `@/lib` and `@/hooks` — nothing else.**
Not `@/components/common`, not `@/config`, not a context or the layout: a primitive that reaches
upward cannot go onto another screen without bringing that along. `check-primitive-boundary.mjs`
holds it, and on its first run it found seventeen crossings — fourteen surfaces importing
the portal container from `common/`, which is `ui/portal-container.ts` now, and two reading the
direction from the locale table rather than from `useDirection()`.

Feature UI is **composed** from primitives, never forked from them. If you find yourself
copying a primitive to change one thing, that thing is a missing variant.

## Headings: who owns the `<h1>`

A page has exactly one `<h1>`, and it is the page's title — what a screen reader lists first
and jumps to with `1`. Nine of fifteen routes had none, because the component every
page drew its title through rendered an `<h2>`.

**The component that draws a screen's title owns its `<h1>`**, and nothing inside the screen
draws another:

| screen | owner of the `<h1>` |
|---|---|
| a plain page | `PageBreadcrumb` — `trail={false}` on the home page, where a trail leads to itself |
| a list | `ListShell` |
| a record | `DetailShell` |
| a dashboard | the page, through `PageBreadcrumb`. `DashboardGrid` draws no title, so its widgets take the level below it: `<h2>` |

**And everything under it is one level down, never two.** `heading-order` runs on every route
 and on every catalogue cell, and reports a skipped level.

## Headings below the `<h1>`: the level where it sits

A component with a title cannot know its level, because the same component lands under a
list's `<h1>`, inside a card and inside a popover. Before that, each decided anyway, in one of
two wrong ways: `Alert` wrote an `<h4>` and `DashboardGrid` an `<h2>` wherever they were, and
`EmptyState` and `ErrorState` drew a heading-sized `<p>` that heading navigation never found.

**The rule is `heading-level.ts`, and it has three halves:**

1. **A titled component reads its level from where it sits** — it renders `Heading`, and
   takes a `level` prop that it passes on to override the context. No component writes `<h2>`
   to `<h6>` as a literal. And not `const Tag = headingTag(useHeadingLevel())` either: the
   compiler's `static-components` rule refuses a component type read from a hook, which is
   why `Heading` exists. `Card`'s title, `Alert`, `EmptyState`, `ErrorState` and a
   `DashboardGrid` widget all work this way.
2. **A component that draws a heading provides one level deeper to what is inside it.**
   `ListShell` and `DetailShell` give 2 under their `<h1>`, `CardContent` gives one under its
   card, and a widget's body one under its title.
3. **A surface that portals starts again**: under its own `<h2>` at 3 — `Modal` and `Popover`
   when they draw a title, `Sheet` always — and at 2 when it draws none. React context flows
   through a portal from the trigger, but the surface is appended to the end of the document,
   and its outline is its own.

With no provider the level is 2, directly under a page's `<h1>`. A state that *is* the page
passes `level={1}`, as `RouteError` does.

**`EmptyState` and `ErrorState` titles are headings, and that was decided rather than
defaulted.** The alternative was a title that only names its box, which reaches a
screen-reader user only once they tab onto the action. An operator moving by heading should
learn that a list is empty the way they learn anything else on the page. The `zero` variant's
title stays a label, because it names the figure beside it and the figure is the reading.

The catalogue hands every cell level 3, under the combination's `<h2>` (`PreviewFrame`), so a
component that writes its own level fails `heading-order` in the one place every component is
rendered. That was proved by putting `Alert`'s `<h4>` back.

## File names

A file under `src/` is named one of three ways, and the way says what it holds. Measured on
2026-09-27 over the 670 files outside `src/app/`:

| | the file is named | count |
|---|---|---|
| a primitive in `src/components/ui/` | **kebab-case, always** — `time-picker.tsx`, `icon-halo.ts` | 169 |
| one component, anywhere else | **after it, in `PascalCase`**: `ComponentCard.tsx` exports `ComponentCard` | 86 |
| one hook | **after it**: `useListQueryUrl.ts` exports `useListQueryUrl` | 18 |
| a module, or a family of components that belong together | **after its subject, in kebab-case** — `options.ts`, and `auth-chrome.tsx`, which exports three | 133 |
| a catalogue cell or entry | after the entry, exporting `<entry>Cell` / `<entry>Entry` | 264 |

A provider and its hook are one component with a companion, so `SessionProvider.tsx` exports
`SessionProvider` and `useSession`. There is no camelCase module name: `localStore.ts` was one,
four times, and is `local-store.ts`.

`tests/gates/file-names.test.ts` holds it. The shape it exists to catch is a PascalCase file
whose export is spelled differently — `PageBreadCrumb.tsx` exported `PageBreadcrumb` for as
long as it existed. A difference in case alone is invisible on a case-insensitive filesystem,
and this repository is developed on more than one, so **rename by case in two moves**
(`git mv A tmp && git mv tmp B`).

`src/app/` is not read: its file names are Next's, and the framework already refuses the
wrong ones.

## Naming

- Components: `PascalCase`. Where the file is named after one, see *File names* above.
- Booleans read as assertions: `disabled`, `readOnly`, `loading` — not `isLoading` unless the
  underlying element uses that.
- Handlers: `onX` for the event, `handleX` for the implementation.

## Related

- Tokens and colour: `design-system`. Keyboard and ARIA specifics: `a11y-rtl`.
- Field components specifically: `schema-forms`.
- Where these files live and the server/client boundary they sit on: `senior-frontend`.
- The catalogue entry every component owes: `component-catalog`.
