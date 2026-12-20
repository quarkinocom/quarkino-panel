/**
 * How much target a control has to grow to be tappable, and what each control
 * that grows one is drawn at.
 *
 * Split out of `checkbox.tsx` for the reason `toolbar-hint.ts` and
 * `status-readout-side.ts` were: jsdom lays nothing out, so a component test
 * cannot ask how big the target ended up. What *can* be tested is the decision
 * — and a hand-computed inset (`-inset-3` beside a 20px box) is the kind of
 * constant that is right once and then silently wrong the day the drawn size
 * changes.
 *
 * The drawn size never changes here. Only the hit area does, and only where a
 * finger is doing the pointing: growing it for a mouse would make two adjacent
 * boxes in a dense row overlap, which turns a correct click into the wrong
 * row's. `responsive` asks for 44 × 44 for anything primary and at least 8px
 * between adjacent targets — the second half of that is the caller's spacing
 * and is written into the catalogue entry rather than guessed at here, because
 * a control cannot see its own neighbours.
 *
 * Named for the decision rather than for `Checkbox`, which was the only caller
 * until `Slider` became the second, `Rating` the third,
 * `OverflowGroup`'s *+N* the fourth, `Badge`'s remove control the fifth
 *, `DataTable`'s row disclosure the sixth and `Switch` the
 * seventh.
 *
 * ## The rule the seven come down to
 *
 * Six of them were decided one at a time, each with its own argument, and a later decision
 * showed the argument was one sentence:
 *
 * > **A control that writes makes room. A control that only opens something
 * > reaches over.**
 *
 * `Slider` sets a value, so it pushes its neighbours away with padding. The
 * checkbox focuses a box, the *+N* opens a panel Escape closes, the badge's
 * cross removes a chip that is still on screen, the disclosure opens a row —
 * all four reach over, because a stray tap on any of them costs a gesture and
 * not a record. `Switch` is the first that writes *and* cannot make room: a
 * `rounded-full` control grown to `h-11 w-11` is a circle, so it reaches for
 * its target and `RecordSwitch` buys the separation with the cell's padding
 * instead. See `ROW_SWITCH_COARSE_PADDING`, which is the only place in this
 * file where both halves are spent at once.
 *
 * The six spend the same arithmetic in six different ways, and the reason
 * is in each component: the checkbox reaches *over* its neighbours with a
 * negative inset, because a stray tap only focuses the wrong box; the slider
 * pushes them away with padding, because a stray tap there sets a value; the
 * rating grows the mark itself and lets the row **wrap**, because the caller
 * decides how many marks are in it and eleven 44px targets fit no phone; the
 * overflow count reaches over from a box a table has already measured, because
 * a stray tap there opens a panel Escape closes; the badge reaches over as the
 * checkbox does, because what has to stay 44px apart is two chips' remove
 * controls and a chip is wider than its control by the whole of its label; and
 * the disclosure reaches over the checkbox it sits beside, because it is drawn
 * to the height a table row already has and cannot grow without changing the
 * table's density.
 *
 * The three that arrived together are the reason this paragraph is worth
 * keeping in step: one change added a constant and left the count at three, and two
 * others each added one and called itself the fourth. All three were right
 * about their own component and wrong about the file, which is what a count
 * kept in a comment does when three people hold it at once.
 */

/**
 * `responsive`'s number, not a preference.
 *
 * 24 is the floor it allows for a target inline in text; a checkbox in a list
 * is not that, so this is the 44 and there is no second constant to disagree
 * with it.
 */
export const COARSE_POINTER_TARGET = 44;

/**
 * Tailwind's spacing unit in pixels — `--spacing: 0.25rem` at a 16px root.
 *
 * Here only so a class string below can be decoded back into pixels and
 * checked against the arithmetic. Nothing styles with it.
 */
export const SPACING_UNIT = 4;

/**
 * The size the box is actually drawn at — `h-5 w-5`, which is 20px on this
 * repo's spacing scale.
 *
 * Declared here beside the arithmetic that consumes it rather than being read
 * back out of the class string, which nothing can do at runtime anyway.
 */
export const CHECKBOX_CONTROL_SIZE = 20;

/**
 * The height of the slider's drawn row — `h-1.5` on the track, which is the
 * tallest thing in the root's flow. 6px.
 *
 * The thumb is not in that flow: Radix wraps it in a `position: absolute` span,
 * so a 16px knob sits *over* a 6px row and contributes nothing to it. Measured
 * on `/catalog/Slider`: the row is 224 × 6 and the thumb is 16 × 16.
 */
export const SLIDER_TRACK_SIZE = 6;

/**
 * Pixels to expand a control by **on every side** so its target reaches
 * `minimum`.
 *
 * Never negative: a control already larger than the minimum is left alone
 * rather than being shrunk, which is the mistake a bare `(minimum - size) / 2`
 * makes and which would pull the target *inside* a card.
 *
 * Rounded up, not down. Half a pixel short of the minimum is short of the
 * minimum, and the rounding direction is the whole difference between a 44px
 * target and a 43px one on an odd-sized control.
 */
export function hitSlop(size: number, minimum: number = COARSE_POINTER_TARGET): number {
  if (!Number.isFinite(size) || !Number.isFinite(minimum)) return 0;
  return Math.max(0, Math.ceil((minimum - size) / 2));
}

/**
 * What the slider's row grows by on each block edge under a coarse pointer.
 *
 * The same arithmetic the checkbox uses, applied to the row rather than to the
 * knob — and the two differ in *how* they spend it, which is a decision
 * and is argued in `slider.tsx`.
 */
export const SLIDER_COARSE_PADDING = hitSlop(SLIDER_TRACK_SIZE);

/**
 * And the class that applies it.
 *
 * A literal, and it has to be: Tailwind reads class names out of the source as
 * text, so a string built from `SLIDER_COARSE_PADDING` at runtime produces no
 * CSS at all — the failure `toggle-group.tsx` records for its twelve pairs and
 * the one `py-1.125` here already shipped. So the number is written twice and
 * `tests/components/hit-slop.test.ts` decodes this one back into pixels and
 * holds it against the arithmetic; change the track height and the test fails
 * until this changes with it.
 *
 * `pointer-coarse:` is Tailwind's own variant for `@media (pointer: coarse)` —
 * the same query `checkbox.tsx` passes to `useMediaQuery`, so the two controls
 * grow under exactly the same condition. CSS rather than the hook here because
 * this one *moves layout*: the hook's server snapshot is `false` for every
 * query, so a JavaScript answer would draw a 6px row on the first paint and
 * shove everything below it down 38px on the second. An invisible expander can
 * afford to arrive late. A row that claims 44px cannot.
 */
export const SLIDER_COARSE_TARGET_CLASS = "pointer-coarse:py-4.75";

/**
 * The size `DataTable`'s row disclosure is drawn at — `h-6 w-6`, 24px.
 *
 * Chosen by measurement rather than by taste, and the measurement is the row:
 * a `DataTable` row is 44.5px with `py-2.5` and a status chip in it, so a 24px
 * control is the largest one that fits inside the height the table already
 * has. Drawn at 28 it made every row 48 — **turning expansion on would have
 * made the same page 3.5px taller per row**, which is a table that changes
 * density because a feature exists.
 *
 * `Button size="icon"` is 36 and would have made it 56. That is the right
 * size for a row action and the wrong one for a disclosure sitting beside a
 * 20px checkbox in the same row.
 *
 * The target is the finger's business and is grown the way `Checkbox` grows
 * its own, in the same table and for the same reason.
 */
export const DISCLOSURE_CONTROL_SIZE = 24;

/**
 * The size one rating mark is drawn at — `h-8 min-w-8`, 32px on this repo's
 * spacing scale.
 *
 * Declared here beside the arithmetic that consumes it, for the reason
 * `CHECKBOX_CONTROL_SIZE` is: the drawn size is a fact about the component and
 * the target is a fact about the finger, and the two only agree by being
 * computed from each other.
 *
 * A rating draws its own box rather than sitting inside a label the way a
 * checkbox does, so 32 is the whole mark — a 24px glyph with four pixels of
 * breathing room on each side. `Rating` is the third caller.
 */
export const RATING_ITEM_SIZE = 32;

/**
 * And the class that grows one to `responsive`'s 44 under a finger.
 *
 * A literal for `SLIDER_COARSE_TARGET_CLASS`'s reason — Tailwind reads class
 * names out of the source as text, so a string built from
 * `hitSlop(RATING_ITEM_SIZE)` at runtime emits no CSS at all — and
 * `tests/components/hit-slop.test.ts` decodes it back into pixels and holds it
 * against the arithmetic.
 *
 * `h` and `min-w` rather than `size`, because one mark is not always square:
 * the numeric treatment draws `10` in it. `min-w` grows a narrow mark to the
 * target and leaves a wide one alone, which is `hitSlop`'s own rule about
 * never shrinking a control that already clears the minimum.
 *
 * The marks **wrap** rather than shrinking when the row runs out of width, and
 * that is what makes a 44px target affordable here: eleven of them is 484px
 * plus gaps and no phone has it, so `rating.tsx` gives the row `flex-wrap` and
 * lets it take a second line. `responsive`'s reshape-never-shrink, applied to
 * the one control in this base that can have twenty targets in a row.
 */
export const RATING_COARSE_TARGET_CLASS =
  "pointer-coarse:h-(--tap-target) pointer-coarse:min-w-(--tap-target)";

/**
 * The height the *+N* count in an `OverflowGroup` is drawn at — `h-6`, 24px.
 *
 * The fourth caller, and the first one that is not a form control. It
 * is a chip in a table cell that opens the rest of the list, and 24 is the
 * height of the avatars it stands beside rather than a number picked here — a
 * count taller than the stack it counts reads as a control that belongs to
 * something else.
 *
 * It spends the arithmetic the way `Checkbox` does, reaching **over** its
 * neighbours with a negative inset rather than pushing them away with padding.
 * The rule the two halves came down to is what a stray tap costs: a
 * stray tap on a slider sets a value, so a slider makes room; a stray tap here
 * opens a panel that Escape closes, which is the cheap kind, and this control
 * sits in a row whose height a table has already measured.
 */
export const OVERFLOW_COUNT_SIZE = 24;

/**
 * The size a badge's remove control is drawn at — `size-4`, 16px.
 *
 * Declared here beside the arithmetic that consumes it, for the reason
 * `CHECKBOX_CONTROL_SIZE` is: the drawn size is a fact about the component and
 * the target is a fact about the finger, and the two only agree by being
 * computed from each other.
 *
 * 16 rather than the 20 a checkbox draws, because this one lives *inside*
 * something: the badge is 22px tall at `size="md"`, and a control that is
 * taller than the line it sits on stops being a chip. `Badge` is the fifth
 * caller, and it spends the slop the way `Checkbox` does rather than the
 * way `Slider` does — the argument is in `badge.tsx`, where the neighbours are.
 */
export const BADGE_REMOVE_CONTROL_SIZE = 16;

/**
 * The block size a `Switch` is drawn at — `h-6`, 24px on this repo's spacing
 * scale. Its inline size is `w-11`, which is already 44.
 *
 * Declared here beside the arithmetic that consumes it, for the reason
 * `CHECKBOX_CONTROL_SIZE` is: the drawn size is a fact about the component and
 * the target is a fact about the finger, and the two only agree by being
 * computed from each other.
 *
 * **One axis, and that is the whole finding.** Measured on `/catalog/Switch`:
 * thirteen switches, every one of them 44 × 24. The inline axis has always
 * cleared the floor and the block axis has always been 20px short, which is
 * why nothing that looked at a bounding box in one dimension ever reported it
 * — and `switch.tsx` contained no `pointer-coarse` at all until recently.
 *
 * It **reaches** rather than making room, and here the choice is forced rather
 * than argued: growing the box to 44 makes `h-11 w-11` of a `rounded-full`
 * control, which is a circle. A switch that is as tall as it is wide has
 * stopped being a switch, so the drawn size stays and only the target grows.
 */
export const SWITCH_CONTROL_BLOCK_SIZE = 24;

/**
 * The gap `responsive` asks for between two adjacent targets, and the first
 * number in this file that is about a control's **neighbours** rather than
 * about the control.
 *
 * The header above says this is deliberately the caller's business, *"because
 * a control cannot see its own neighbours"*, and that stayed true for the
 * first six consumers. `RecordSwitch` is the seventh and it is the first that
 * can: a switch in a table row has exactly one kind of neighbour — the same
 * control, one row up — and the distance between them is the table's row
 * pitch, which is a number this repo has measured.
 *
 * So the constant lands here rather than in an entry, and it lands with the
 * reason it could not before.
 */
export const COARSE_TARGET_SEPARATION = 8;

/**
 * What a `Switch` reaches over on each block edge under a coarse pointer, and
 * the class that applies it.
 *
 * `-inset-y-2.5` is 10px, which is `hitSlop(24)`, and it is written as a
 * literal for `SLIDER_COARSE_TARGET_CLASS`'s reason: Tailwind reads class
 * names out of the source as text, so a string built from the arithmetic at
 * runtime emits no CSS at all. `tests/components/hit-slop.test.ts` decodes it
 * back into pixels and holds it against `hitSlop()`.
 *
 * The expander is a child of the control rather than a sibling of it, which is
 * the mechanism `Checkbox` uses and is not a stylistic choice: a `<label>`
 * around a `role="switch"` forwards nothing, because a `<button>` is not a
 * labelable element, so an absolutely-positioned sibling would swallow the tap
 * and do nothing with it.
 */
export const SWITCH_COARSE_REACH = hitSlop(SWITCH_CONTROL_BLOCK_SIZE);

/**
 * And the block padding a **row** of switches needs on top of the reach.
 *
 * Reaching gives the target its 44px. It cannot give the 8px between one row's
 * target and the next, and at a `DataTable`'s measured 44.5px row pitch the
 * reach alone leaves **0.25px** — targets that tile, in a column where a stray
 * tap *writes*. That is the one case `hit-slop.ts` has not had before: the
 * checkbox, the overflow count, the badge's cross and the row disclosure all
 * reach into a neighbour whose worst outcome is a focus ring or a panel that
 * Escape closes.
 *
 * So the two halves are spent together and each does what the other cannot:
 *
 * | | |
 * |---|---|
 * | the reach | 24 + 2 × 10 = **44**, the target |
 * | this padding | 24 + 2 × 4 = 32 of content, + 20 of the cell's own `py-2.5` = a **52.5px** row |
 * | the two | a 44px target centred in 52.5px leaves 4px each side, so one row's target and the next are **8px** apart |
 *
 * `py-1` is 4px, which is this expression, and it is a literal for the reason
 * above. Under a fine pointer nothing moves and the row stays 44.5px — the
 * density cost is what a finger costs, not what the feature costs.
 */
export const ROW_SWITCH_COARSE_PADDING =
  hitSlop(SWITCH_CONTROL_BLOCK_SIZE, COARSE_POINTER_TARGET + COARSE_TARGET_SEPARATION) -
  SWITCH_COARSE_REACH;

/** `py-1` — see `ROW_SWITCH_COARSE_PADDING` for why the number is written twice. */
export const ROW_SWITCH_COARSE_PADDING_CLASS = "pointer-coarse:py-1";
