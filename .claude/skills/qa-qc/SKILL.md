---
name: qa-qc
description: The manual quality gate — the per-component and per-screen checklist that automation cannot cover, and the cross-cutting checks a green build will not catch. Use before calling any piece of work done.
---

# QA / QC

`testing` covers what a machine checks. This covers what only a person can, and it is where
most of the defects in an admin panel actually live.

## Per-component gate

Before a component leaves review:

- [ ] All five states rendered and inspected: loading, empty, error, success, partial.
- [ ] **Empty is visually distinct from zero.**
- [ ] Keyboard-only: reachable, operable, focus visible, focus returns after a layer closes.
- [ ] Both themes, side by side. Nothing invisible, nothing shouting.
- [ ] Both directions. No physical-property leakage (`ml-`, `right-0`, `text-left`).
- [ ] No hex, no arbitrary Tailwind value. Tokens only.
- [ ] Ref forwards; the underlying element's props pass through.
- [ ] Entry exists in the component catalogue with its variants and full state matrix, per `component-catalog`.
- [ ] Long content, empty content and a very long single word all handled without breaking
      layout.

## Per-screen gate

- [ ] Every documented failure code is handled — no raw crash. The backend documents
      401/403/404/409/422/429.
- [ ] Error UI shows the server `message` and the `requestId` when there is one.
- [ ] RBAC: without the capability, the control is hidden **and** the server blocks it.
      Verify the second half; hiding alone is not the test.
- [ ] Interrupted flow: fill half a form, navigate away, come back. Is the work gone?
- [ ] Slow network: throttle to 3G. Do skeletons appear, or does the screen sit blank?
- [ ] Copy: consistent verbs through the flow. If the button says Publish, the toast says
      Published.
- [ ] Numbers, dates and currency formatted through the formatter, not inline.
- [ ] Responsive per `responsive`: 375, 768, 1440 and 1920, both directions, sidebar expanded and collapsed.
- [ ] At 375px: every target thumb-sized, primary action reachable without scrolling, nothing depends on hover.
- [ ] **The page body never scrolls sideways.** Check `document.documentElement.scrollWidth`
      against `clientWidth`, at every width. A wide child scrolls inside its own box; when it
      does not, the usual cause is a flex parent without `min-w-0`, which defaults to
      `min-width: auto` and grows to fit its widest descendant.
- [ ] Below `lg`, the bottom bar covers nothing. The last row of content must be reachable —
      scroll to the end and look, rather than trusting the padding.

## Cross-cutting checks a green build misses

These are the ones that make a panel feel unfinished even when every test passes:

- **The same interaction behaves the same everywhere.** Filter, sort, bulk-select, save-view —
  if one list does it differently, the panel has two personalities.
- **Console is clean.** No warnings, no hydration mismatches, no key warnings. A hydration
  mismatch shipped in this repo once already and only surfaced in the browser.
- **No layout shift** on load or on theme toggle.
- **Nothing computed client-side that should be a backend widget** (see `analytics`).
- **No product vocabulary in the base** (see `panel-foundation`).

## Verify in the browser, not in the build

A lesson this repo has already paid for: `lint`, `typecheck` and `build` all passed green
while the app had an **infinite render loop** that stopped every chart from rendering, and a
hydration mismatch. Neither is detectable without opening the page.

**Open the screen. Read the console. Tab through it.** Every time.

## A screen reader, on a script

Every accessibility claim here is made by axe, jsdom, `ariaSnapshot` and a keyboard script.
None of them can hear an announcement order, a live region that talks over itself, or a name
that is present and useless. So a person runs this, with a real screen reader, before a
release a fork takes — **a script, not a wander**, so two passes can be compared.

**Two pairs, one of them in Persian:**

| pair | platform | locale |
|---|---|---|
| NVDA + Firefox | Windows | `en`, then `fa` |
| VoiceOver + Safari | macOS (and iOS for the phone layout) | `en` |

Serve the build with fixtures (`API_FIXTURES=1 … npm start`) so every pass reads the same
records. Switch to Persian from the header's language control, not by editing the cookie —
the control is part of what is being tested.

**The script**, each step with what should be heard:

1. **Sign in** at `/signin`. Each field is announced by its label; a wrong password is read
   out where it appears, without focus moving; the theme toggle says whether dark is on.
2. **The skip link** is the first Tab stop on `/users` and lands in `main`.
3. **Filter** `/users`: the filter bar's controls are named, and the result count is
   announced once, after the debounce — not per keystroke.
4. **Sort** a column: the header announces its sort state; `role` offers no sort, and says
   nothing that suggests it does.
5. **Select rows** and **run the bulk action**. It fails one record on purpose: the bar reports
   per record, and the failure is announced without taking focus from the bar.
6. **Open a record** from `/orders`: the reference is read as one run in `fa` (`#` at the
   right end), and the tab list is reached before the metadata column.
7. **Fill a `SchemaForm` with an error** (`/catalog/SchemaForm`, the error cell): each error
   is read with its field; submitting moves focus to the first invalid field and says why.
8. **The palette** (`⌘K`/`Ctrl+K`, and from inside a dialog): the listbox announces the number
   of results and the highlighted row as it moves.
9. **A toast**: submit the `SchemaForm` cell with valid input twice in quick succession — each
   "Saved" is read once, and the second does not cut the first off. Then switch the language
   with the network off (the browser's offline mode): the failure toast is read, and the page
   is still in the language it was in.
10. **The notification bell**: its name carries the unread count; the panel opens as a named
    dialog; Escape returns focus to the bell.
11. **Sign out** from the account menu (inside *Settings and account* on a phone): it is a menu
    item, and the sign-in page is what is announced next.

**Record the pass on the issue**, one comment per pair: screen reader and browser versions,
locale, and per step *heard as expected* or what was heard instead. Every deviation is filed as
its own issue with the step number — a finding written only into the pass record is lost the
next time somebody runs the script.

## Feedback loop

When you find a defect that is not yours to fix, file it with a label — `bug`, `question`,
`proposal`, `blocked`, `needs-backend` — rather than working around it silently. A workaround
with no issue behind it becomes permanent.

## Related

- Automated layers: `testing`. The done bar: `definition-of-done`.
