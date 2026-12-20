---
name: window-manager
description: The multi-window system — floating panels that move, resize, minimise and maximise; the layering scale everything stacking shares; focus, keyboard, persistence and connection lifecycle. Use when building the window system, anything that opens in one, or anything that stacks above the page.
---

# Window Manager

An operator watching four machines' logs side by side, resizing one, maximising another and
minimising a third, is running a windowing system inside a web page. It is the most stateful
subsystem in the base, and the one whose failures are least visible in a screenshot.

## The window model

A window is a **floating, persistent workspace**, not a dialog. The difference matters:

| | Dialog | Window |
|---|---|---|
| Blocks the page | Yes | No |
| How many at once | One meaningful one | Several, by design |
| Lives past a task | No | Yes — it is the task |
| Carries work | Rarely | Usually — a stream, a session |

Operations: **open, close, move, resize, minimise, restore, maximise, focus.** A cap on
simultaneous windows exists and is enforced — an operator who opens thirty log streams has
made a mistake the interface should prevent, not honour.

Minimised windows go somewhere visible. A window that vanishes when minimised is a window the
operator has lost, and they will open a second one.

## Layering — one scale, no exceptions

Everything that stacks shares one scale. **No component may carry a numeric z-index.**

Today the repo has nine different ad-hoc values (`z-1` through `z-99999`) and zero portals,
which is exactly the situation this prevents: a stacking bug that only appears in combinations
nobody tested.

| Token | Band | What sits there |
|---|---|---|
| `--z-base` | 0 | Page content |
| `--z-chrome` | 10 | Header, sidebar, bottom bar |
| `--z-window` | 100–899 | Floating windows — **a band, not a value** |
| `--z-modal` | 900 | Modal dialogs and their backdrop |
| `--z-overlay` | 1000 | Dropdown, popover, tooltip, context menu |
| `--z-toast` | 1100 | Toasts |
| `--z-palette` | 1200 | Command palette |
| `--z-progress` | 1300 | Route progress bar |

**Overlay sits above modal, not below.** A dropdown opened from inside a dialog has to paint
over it, and a transient popper is always owned by whatever is beneath it. The tidier-looking
order puts a dialog's own menu behind the dialog — found by testing the combination rather
than by reading the table.

Windows need a **band** because they stack among themselves: focusing one raises it above its
siblings without ever crossing into the overlay band. Allocate within the band at runtime;
never let a window exceed it.

**The band is the only thing that stacks — never the DOM order.** The frames render in
the order they were opened and stay there. They used to render in stacking order, so raising a
window moved its node to the end of the list — and a pointer press raises, and a browser fires
no `click` on a node that moved between `pointerdown` and `pointerup`. Every first click on a
window behind another was lost: its Minimise, its close, anything in it. The keyboard path was
untouched, which is why every gate that drives windows by keyboard stayed green. **Any layer
that reorders on press has this bug**; a z-index does not.

**Chrome is below the band, always.** The header was `z-modal` — the template's `z-99999`
rewritten to the highest named band — so a maximised window's title bar and a phone window's
switcher were under it, and a click on Restore landed on the header. It is `z-chrome` now. A
window covering the header while it is maximised is the design: its own controls are what the
operator needs, and Restore gives the header back.

Everything layered renders into **one shared portal root** in the app shell. Rendering in place
means the nearest ancestor with a transform or a filter creates a stacking context and silently
traps the layer — which is why `z-99999` was necessary before and will not be after.

## Focus

- **One window has focus at a time**, and it is visually unmistakable which. An operator with
  four windows open needs to know where the keyboard is pointing.
- Clicking a window focuses and raises it — **and does what was clicked**, in the same click.
  `e2e/windows.spec.ts` presses the rear window's Minimise once.
- A dialog opened from inside a window is **modal to the page**, not to the window. It sits in
  the modal band and traps focus until dismissed. A dialog that appears to belong to a window
  but blocks the others is a lie about what is happening.
- Closing or minimising a window returns focus to the next window, or to the element that
  opened it if none remain.
- Escape closes the **topmost layer only**. A window with an open dropdown loses the dropdown
  first, then the window. The current Modal registers a document-level Escape listener that
  would close every open layer at once — do not repeat that.

## Keyboard

A drag-only window system is unusable without a mouse, and an operator who lives in this panel
often prefers the keyboard. Every operation has a keyboard path:

- **Cycle** between open windows, forwards and backwards.
- **Move** the focused window by arrow keys once move mode is entered; a modifier moves faster.
- **Resize** the focused window by arrow keys in resize mode.
- **Minimise, maximise, restore, close** the focused window.
- **Snap** to a half or quadrant.

Entering move or resize mode is announced, and the resulting position or size is announced on
exit. A window's title is its accessible name; its controls have names, not just icons.

## Persistence

- Position, size, minimised and maximised state persist **per user, per window identity**, and
  restore on reload. An operator who arranged four log windows should not rearrange them after
  every deploy.
- What a window was *showing* persists as identity, not as content. A restored log window
  reconnects; it does not replay a stale buffer as if it were live.
- Persisted geometry is validated on restore. A window saved on a 2560px display must not open
  off-screen on a laptop — clamp it into the viewport.

## Direction

Window chrome mirrors in RTL: control clusters, resize handles, and the side a window snaps to.
The **content** of a window follows its own direction — a log stream of Latin output stays LTR
inside an RTL panel, isolated per `a11y-rtl`.

Positions are stored in a direction-neutral form. Storing "200px from the left" and reading it
in RTL puts the window somewhere the operator did not leave it.

## Lifecycle and cost

This is where the leaks are. The driving case couples a window to a live connection: a **one-shot token, then a
socket** for a log tail or any other live stream.

- **Minimised or hidden means suspended.** Stop rendering, and stop or pause the stream per its
  kind — a log tail can drop messages, a terminal session cannot.
- **Closed means torn down.** The socket closes, listeners detach, buffers release. Verify this
  by opening and closing repeatedly and watching memory, not by reading the code.
- **Reconnect requests a fresh token.** One-shot means one shot; reusing a token is both broken
  and a security finding.
- **Retained content is capped per window**, dropping from the head. Four unbounded log views
  will eat the tab.
- DOM writes batch per animation frame. Rendering per message is how a log view becomes a
  freeze.

## Mobile

Floating windows do not work on a phone, and shrinking them is not an answer.

Below the breakpoint `responsive` sets, the system degrades to **one full-screen view at a
time with a switcher** between open windows — the same set, a different presentation. Move and
resize are unavailable and their controls are not shown, rather than shown and doing nothing.

## Review checklist

- Does any component carry a numeric z-index? (Must be none.)
- Dropdown inside a window, dialog from a window, toast above both — all correct?
- Escape with two layers open: does it close only the top one?
- Can every operation be done without a mouse, and is the result announced?
- Does a minimised window suspend its stream? Does a closed one tear it down?
- Open and close a window twenty times — does memory return to where it started?
- Restore a layout saved on a larger display — does the window land on-screen?
- Does the mobile fallback hide move and resize, rather than showing dead controls?

## Related

- Layering tokens live in `design-system`; the portal root is part of the app shell.
- Keyboard and announcement rules: `a11y-rtl`. Buffer and render cost: `performance-budget`.
- The mobile breakpoint and its shell: `responsive`. Who this is for: `operator-experience`.
- Which indicator a connecting window shows: `loading-and-feedback`.
