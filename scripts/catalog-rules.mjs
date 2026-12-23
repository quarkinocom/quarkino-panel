/**
 * Catalogue rules that are worth testing on their own, apart from the script
 * that runs them.
 *
 * `scripts/catalog.mjs` reads the real `src/catalog/meta.ts` and writes a real
 * file, so proving a rule through it means building a second repo. A rule over
 * declared data does not need one: it needs entries, which are objects. So the
 * rule lives here, `catalog.mjs` calls it, and `tests/gates/` feeds it both a
 * control that satisfies it and every way of failing it.
 */

/**
 * Files under `src/components/ui/` that are not primitives, and so need no
 * catalogue entry.
 *
 * Here rather than in `scripts/catalog.mjs` because two things read it: the
 * gate, and the MCP server's staleness check. They had a copy each, and the
 * copies disagreed the moment the editor landed — the server reported a
 * perfectly current index as stale because it had never heard of the two
 * files the gate had just been told to ignore.
 */
export const NOT_A_PRIMITIVE = new Set([
  // Shared internals: class strings and three glyphs the menu components
  // import. It takes no props and renders nothing on its own, which is
  // `component-standards`' own test for what belongs in `ui/`.
  "menu-parts",
  // A chosen value's chip and its remove button, shared by `Combobox` and
  // `TagsInput` so the two fields cannot draw two kinds of chip.
  "chip-parts",
  // The square an icon sits in, shared so five call sites cannot drift into
  // five corners again. A class string, not a component.
  "icon-halo",
  // The editor's parts. `editor.tsx` is the component and carries the entry;
  // `editor-surface` is the ProseMirror instance, which exists only inside a
  // `next/dynamic` boundary, and `editor-toolbar` renders nothing without an
  // editor handed to it. The other two are a ProseMirror `Node` and an
  // `Extension` — plain objects, not components. `editor-dialogs` are the
  // toolbar's two questions — where a link goes, which picture — opened only
  // from the toolbar and behind the same boundary.
  "editor-surface",
  "editor-toolbar",
  "editor-dialogs",
  "editor-direction",
  "editor-video",
  // The shell's surfaces, each the half of a primitive that is drawn only once
  // somebody opens it: the palette's dialog, the tour while it runs, the
  // windows' chrome and the inbox behind the bell. Each sits behind a
  // `next/dynamic` boundary in the primitive that carries the entry
  // (`CommandPaletteProvider`, `TourProvider`, `WindowProvider`,
  // `NotificationCentre`), so no page's first load pays for it.
  "command-palette-dialog",
  "tour-runner",
  "window-layer",
  "notification-panel",
  // Two more halves of that kind, inside a list: what `ColumnPicker` opens and
  // what `BulkActionBar` asks before an action that needs a value runs. Each is
  // behind a `React.lazy` boundary in the primitive that carries the entry, so a
  // list paints with the button alone.
  "column-picker-menu",
  "bulk-ask-dialog",
  // A time of day, its wire format, and the three columns a picker draws it
  // in. `phone-input-value`'s bargain: what can be *wrong* is here, what is
  // drawn stays in the component, and jsdom lays nothing out.
  "time-picker-value",
  // `DecisionQueue`'s outcomes, the type that carries a required reason, and
  // the arithmetic of moving through a queue: the half a test can hold.
  "decision-queue-model",
  // Where `YouTubeEmbed`'s player comes from: the host, the one parameter, and
  // the escaping of an id that is data. A string, not a component.
  "youtube-embed-src",
  // The tour spotlight's geometry. The ring is drawn a fixed distance outside
  // whatever a screen registered as an anchor, and takes that target's corner
  // plus the distance — the concentric rule one layer out. Arithmetic, and
  // jsdom cannot be asked where anything ended up.
  "tour-spotlight",
  // `StatusReadout`'s side arithmetic, split out for the same reason
  // `editor-direction` was: it is the half a test can hold, because jsdom lays
  // nothing out and so cannot be asked where a panel ended up.
  // `SortableList`'s two halves. `sortable-parts` is the seam between them and
  // imports nothing but React — deliberately, because a type imported from the
  // drag module would pull `@dnd-kit` into the eager graph and undo the
  // `next/dynamic` boundary it exists for. `sortable-drag` is the ~30 KB behind
  // that boundary; it renders nothing without a list handed to it, which is
  // `editor-surface`'s situation exactly.
  "sortable-parts",
  "sortable-drag",
  "status-readout-side",
  // The four logical sides and where each lands, which `status-readout-side`
  // held alone until `Tooltip` needed the same translation. A property of the
  // writing direction rather than of either component, so it lives beside them
  // both — `hit-slop` is the precedent.
  "logical-side",
  // `Sheet`'s dismissal arithmetic: which way the panel travels to be dragged
  // shut, and how far. Split out because the failure it prevents is a *sign* —
  // `start` is the physical left in English and the physical right in Persian,
  // so getting it backwards leaves a sheet that is dismissible in one locale
  // and silently immovable in the other.
  "sheet-dismiss",
  // And `Sheet`'s other measurement: which of a scrolling body's two edges has
  // content out of view. Split out for the reason above one step along — the
  // comparison everybody writes for "scrolled to the bottom" is off by a
  // fraction of a pixel on a real display, and jsdom cannot be asked how tall
  // anything ended up.
  "scroll-overflow",
  // `Toolbar`'s hint geometry, split out for the same reason again.
  "toolbar-hint",
  // The ground the four floating panels are drawn on. A class string and
  // nothing else, on `menu-parts`' terms — and it exists because the height cap
  // those four needed arrived four separate times, once per surface, each after
  // the same defect was found again.
  "layer-surface",
  // The node every layered surface portals into, and the id it carries.
  // A hook and a constant: fourteen primitives read it, so it lives in the
  // layer they are in rather than in `common/`, where only the one-line
  // element the root layout mounts is left.
  "portal-container",
  // The one disclosure marker, on `menu-parts`' terms: a glyph and two
  // rotations that five components drew five different ways. It takes no props
  // about openness — it reads `data-state` off whatever it is standing in — so
  // there is nothing for an entry to declare states or variants about.
  "disclosure-parts",
  // Which `aria-*` attributes belong on a popover panel. Not geometry, but the
  // same argument: it is the half of `popover.tsx` that can be silently wrong,
  // and a pure function is the only shape a test can hold it in.
  "popover-labelling",
  // `Progress`'s reading of `value` and `max`, and the rounding rule for the
  // figure beside the bar. Split out for the same reason once more: it is the
  // half that can be wrong, and jsdom cannot be asked how wide a fill ended up.
  "progress-value",
  // Where a `Sparkline`'s points land inside its box. Same reason again, with
  // one addition: jsdom will not lay out an SVG at all, so the only shape the
  // arithmetic can be tested in is this one — and the mistakes worth catching
  // are a single point dividing by zero, a flat series dividing by zero on the
  // other axis, and a `NaN` reaching the `points` attribute, where the browser
  // silently drops the whole path and leaves a cell nobody can explain.
  "sparkline-path",
  // `ButtonGroup`'s join: which corners a segment keeps, which edge collapses
  // into its neighbour, and which axis a separator runs along. Split out
  // because it is the half that is *silently* wrong — a physical corner is
  // correct in every screenshot taken in English — and, until this arrived,
  // the half `check-logical-properties.mjs` could not see, because it read
  // only `.tsx`. It reads both now.
  "button-group-join",
  // The coarse-pointer target arithmetic — `responsive`'s 44, the sizes the
  // two controls that grow one are drawn at, and the class the slider applies.
  // Split out for the same reason a third time: jsdom lays nothing out, so it
  // cannot be asked how big a tap target ended up — but it can be asked what
  // the number should have been. Named for the decision rather than for
  // `Checkbox`, which was the only caller until `Slider` became the second.
  "hit-slop",
  // Where a press on a slider's rail would land, and how much of it that would
  // repaint. Split out for the reason above once more — jsdom lays nothing out,
  // so it cannot be asked how wide a band came out — plus one this file has not
  // had before: every function in it *mirrors* a specific piece of Radix's own
  // arithmetic, because the band is a claim about what a press is going to do.
  // A test is the only place that mirroring can be argued rather than
  // rediscovered by somebody watching a band stop one step short of their click.
  "slider-preview",
  // `DataTable`'s window arithmetic once a row can be taller than the others.
  // Split out for the same reason a fourth time: jsdom lays nothing out, so it
  // cannot be asked where a window ended up — but it can be asked what four
  // thousand rows, a 48px row and four open panels resolve to, and the defect
  // it exists to prevent was measured in a browser as a 500px drag that came
  // back to zero.
  "data-table-window",
  // The table's phone rendering. `DataTable` draws it and nothing else does, so
  // its own page would be a second entry for one component.
  "data-table-cards",
  // The grab bar `Modal` and `ConfirmDialog` share while they are sheets.
  "dialog-handle",
  // `Combobox`'s arrow ring, once the listbox holds a row that acts instead of
  // choosing. Split out because the wrap-around across that boundary is silent
  // when it is wrong — the wrong row highlights, Enter takes it, nothing
  // throws — and because the active row is an index, which jsdom will not show
  // anybody.
  "combobox-rows",
  // How much of a `Modal` header row the floating close button has claimed.
  // Split out for the same reason once more: jsdom cannot be asked whether a
  // centred title ended up off-centre, but it can be asked which side the
  // reservation belongs on.
  "modal-header-inset",
  // `Breadcrumb`'s collapse arithmetic and its one direction fact — which
  // separators mirror. Same reason a third time: jsdom lays nothing out, so
  // the decision has to be reachable without rendering the trail.
  "breadcrumb-trail",
  // `Card`'s two decisions that can be silently wrong: which element it is
  // (a `<section>` without a name is not a landmark, it is a generic nobody
  // reaches) and which heading its title takes. jsdom has no accessibility
  // tree, so neither could be checked by rendering the component even if it
  // laid anything out.
  "card-semantics",
  // `Item`'s element choice: a row inside a group is an `<li>`, a row outside
  // one is not, and `asChild` composes with that rather than replacing it.
  // Split out for the same reason `card-semantics` was, one step further —
  // jsdom would happily render an `<li>` with no list around it and report
  // nothing, because the question is whether a screen reader counts the rows
  // and jsdom has no accessibility tree to be asked.
  "item-semantics",
  // `AspectRatio`'s ratio arithmetic, split out for the same reason a third
  // time: jsdom cannot be asked how tall the box came out, but it can be asked
  // what `"16:9"` and a `NaN` resolve to — which is where the defect would be.
  "aspect-ratio-value",
  // `Pagination`'s window: which page numbers the row draws, and what a typed
  // page number means. Same reason again — jsdom lays nothing out, so it cannot
  // be asked how the row came out, but it can be asked what seven pages and
  // four thousand resolve to, which is where every mistake worth catching is.
  "pagination-window",
  // `Carousel`'s position and step arithmetic, split out for the same reason a
  // fourth time: jsdom lays nothing out, so it cannot be asked which slide
  // ended up in view — but it can be asked which of a set of boxes overlaps a
  // viewport most, and which way that is in Persian.
  "carousel-scroll",
  // `DropZone`'s drag arithmetic: whether a drag carries files at all, how
  // deep the pointer is nested, and what survives a drop. Same reason a sixth
  // time, with one extra — jsdom does not merely lay nothing out, it dispatches
  // no drag at all, so this is the only shape any of it can be tested in.
  "drop-zone-drag",
  // `Separator`'s alignment and its two class tables. Same reason a fifth
  // time: jsdom cannot be asked which side of a label the rule ended up on,
  // but it can be asked which segments an alignment draws — which is the half
  // that mirrors wrong in Persian and reports nothing when it does.
  "separator-parts",
  // `MaskedInput`'s template: what a slot accepts, what the value is drawn as,
  // and where the caret goes afterwards. Split out for the same reason once
  // more, with the sharpest version of it — a caret that leaves for the end of
  // the field after every keystroke is invisible in a screenshot and in a
  // computed style, and is the whole reason the component exists. jsdom lays
  // nothing out, but it can be asked what a Backspace over a separator should
  // have done.
  "masked-input-mask",
  // `PhoneInput`'s canonical value: the code/national split, the join, and the
  // digit conversion. Split out so the one place that owns the stored shape is
  // a place a unit test can import — Node's type stripping cannot load `.tsx`,
  // and before it was shared this logic was private to a control only `SchemaForm`
  // could render.
  "phone-input-value",
  // `Toast`'s cap: which card leaves when the stack is full, and the
  // rule that a pending card never does. A decision about a queue, held by a
  // unit test rather than by a DOM.
  "toast-queue",
  // The indicator `ToggleGroup` and `Tabs` both slide: which child is
  // chosen, and where it is in the container's content. One measurement with
  // two callers, and the geometry a unit test can hold.
  "sliding-indicator",
  // `Stepper`'s reach and ordering: which step id resolves to which index, how
  // far forward a marker may be pressed, the high-water mark that keeps a step
  // you have been past from un-completing itself when you go back to look at
  // it, and whether a step reads as done, current, upcoming or invalid. Same
  // reason as the rest — jsdom lays nothing out — with the twist that none of
  // this is geometry at all: it is ordering, which is the half all four source
  // blocks got wrong in the same way and which no screenshot would report.
  "stepper-reach",
  // `OneTimeCodeInput`'s value: which characters a mode accepts, the Persian
  // and Arabic-Indic conversion `input-otp`'s own `^\d+$` cannot do, and the
  // rule that picks a code out of a pasted message. Split out for the sharpest
  // version of the usual reason — filtering "You have 2 messages. Code 123456"
  // down to its digits gives `212345`, and a field that has quietly filled
  // itself with the wrong code is correct in every screenshot ever taken of
  // it.
  "one-time-code-value",
]);

/** The four `component-catalog` requires of a form control. */
export const FORM_CONTROL_STATES = ["filled", "invalid", "required", "overflow"];

/**
 * A form control declares all four, or says why one does not exist for it.
 *
 * The rule the catalogue had until now was "declares *some* states", which an
 * entry omitting `invalid` passed — and an entry that never shows an error is
 * exactly the one that gets rebuilt the first time somebody needs to show one.
 *
 * `notApplicable` is the escape hatch, on the same terms as
 * `e2e/a11y-suppressions.ts`: it carries a written reason, and an exemption
 * for a state the entry *does* declare is itself a failure. Otherwise the
 * hatch becomes the way every entry opts out, quietly, one at a time.
 */
export function checkFormControl(entry) {
  const failures = [];
  if (!entry.formControl) return failures;

  const at = `entry "${entry.name}"`;
  const declared = new Set(entry.states ?? []);
  const excused = entry.formControl.notApplicable ?? {};

  for (const [state, reason] of Object.entries(excused)) {
    if (!FORM_CONTROL_STATES.includes(state)) {
      failures.push(`${at} excuses "${state}", which is not one of the form-control states.`);
      continue;
    }
    if (declared.has(state)) {
      failures.push(
        `${at} both declares "${state}" and says it does not apply. One of the two is wrong.`,
      );
    }
    // A reason has to be a reason. "n/a" passes a non-empty check and tells
    // the next reader nothing, which is how an exemption list rots.
    if (typeof reason !== "string" || reason.trim().length < 20) {
      failures.push(
        `${at} excuses "${state}" without saying why. Write the sentence — a state that is ` +
          `absent for a reason and a state nobody thought about look identical without one.`,
      );
    }
  }

  for (const state of FORM_CONTROL_STATES) {
    if (declared.has(state)) continue;
    if (state in excused) continue;
    failures.push(
      `${at} is a form control and neither declares "${state}" nor records why it does not ` +
        `apply. See component-catalog: absence must be a decision.`,
    );
  }

  return failures;
}

/**
 * Every state `CatalogState` allows, so a typo cannot become an exemption.
 *
 * A second copy of `src/catalog/types.ts`, because this file is plain
 * JavaScript a scanner runs and that one is a type a compiler erases. The copy
 * is unavoidable; **keeping it in step by hand was not**, and it went wrong
 * while `confirmed` was being added — the state reached the type and not this
 * array, and the symptom was a legitimate exemption rejected as a typo.
 *
 * `tests/gates/state-union-parity.test.ts` now holds the two together, in both
 * directions, and reads the union out of `types.ts` as source text.
 * Adding a state here or there and not the other fails `npm test` naming the
 * member. Keep the order aligned with the union for a reader diffing them —
 * the gate does not require it, because a reordering is not a way to be wrong.
 */
export const CATALOG_STATES = [
  "default",
  "hover",
  "focus-visible",
  "active",
  "disabled",
  "read-only",
  "confirmed",
  "loading",
  "empty",
  "zero",
  "error",
  "partial",
  "filled",
  "invalid",
  "required",
  "overflow",
  "minimal",
  "long",
];

/**
 * States the catalogue cannot put a cell into, and does not pretend to.
 *
 * `hover`, `focus-visible` and `active` belong to the pointer and the
 * keyboard. `CatalogEntryView.tsx` labels those cells *try it* and the browser
 * gate skips them, so an exemption for one is not an exemption — it is a
 * record of something nobody was ever going to check.
 *
 * The canonical list is `src/catalog/states.ts`, which the page and the
 * browser gate both import. This copy exists because `catalog-mcp.mjs` imports
 * this file and `.mcp.json` launches it as plain `node`, with no type
 * stripping — a `.ts` import here is an MCP server that does not start. The
 * two are held together by `tests/gates/state-union-parity.test.ts`.
 */
export const LIVE_ONLY_STATES = ["hover", "focus-visible", "active"];

/**
 * The shape of an `undemonstrated` record. The claim it makes is checked in
 * `e2e/catalogue.spec.ts`, which is the only thing here that can see a cell.
 *
 * Split the way `checkFormControl` is split: what can be decided from the
 * declaration alone is decided at lint time, in milliseconds, and only the
 * half that genuinely needs a browser costs a page load.
 */
export function checkUndemonstrated(entry) {
  const failures = [];
  const recorded = entry.undemonstrated;
  if (!recorded) return failures;

  const at = `entry "${entry.name}"`;
  const declared = new Set(entry.states ?? []);

  for (const [state, reason] of Object.entries(recorded)) {
    if (!CATALOG_STATES.includes(state)) {
      failures.push(`${at} records "${state}" as undemonstrated, which is not a state.`);
      continue;
    }
    // Excusing a state you do not declare is not an exemption, it is a leftover
    // — and it is exactly what stays behind when the fix removes the state
    // instead of the record.
    if (!declared.has(state)) {
      failures.push(
        `${at} records "${state}" as undemonstrated but does not declare it. Remove the ` +
          `record: there is no cell for it.`,
      );
    }
    if (LIVE_ONLY_STATES.includes(state)) {
      failures.push(
        `${at} records "${state}" as undemonstrated, and no cell can demonstrate it — the ` +
          `catalogue already labels it "try it" and the gate already skips it.`,
      );
    }
    // The same bar `formControl.notApplicable` sets, and for the same reason:
    // "n/a" passes a non-empty check and tells the next reader nothing.
    if (typeof reason !== "string" || reason.trim().length < 20) {
      failures.push(
        `${at} records "${state}" as undemonstrated without saying why. Write the sentence, ` +
          `or name the issue that will fix it.`,
      );
    }
  }

  return failures;
}

/**
 * How a cell may reach a variant it is rendered under.
 *
 * Three forms, because all three are already written in this repo and none of
 * them is wrong: the property access every cell but one uses, the bracket form
 * a computed key would need, and a destructure. If a fourth appears, add it —
 * a gate that cries wolf gets switched off, and the point of listing the forms
 * rather than testing for the bare word `variant` is that
 * `({ state, variant, t }) => …` mentions it while reading nothing.
 */
const variantAccess = (key) =>
  new RegExp(
    String.raw`variant\s*\.\s*${key}\b` +
      String.raw`|variant\s*\[\s*["']${key}["']\s*\]` +
      String.raw`|\{[^}]*\b${key}\b[^}]*\}\s*=\s*variant\b`,
  );

/**
 * A declared variant is an axis the cell actually renders.
 *
 * The catalogue's claim is that an entry cannot quietly skip an axis, because
 * the matrix is rendered from the declaration. It stopped short at two steps.
 * The first: a cell can render a *state* it does not demonstrate.
 * The second: a cell can ignore `variant` entirely, and then the
 * page draws the same grid once per combination under different headings.
 * `Combobox` did, for two values of a `mode` prop the component has never had.
 *
 * Both halves of that are invisible in the same way. A screenshot baseline of
 * two identical grids matches itself; the state gate reads only the first
 * combination; and `catalog_search` answers for the fiction as confidently as
 * for the fact. So the declaration is held to the cell, at lint time, where it
 * costs nothing.
 *
 * Static rather than measured, deliberately. The browser could compare one
 * combination against another, but two combinations *may* legitimately render
 * alike — `NumberValue` with `compact: auto` and `compact: never` are the same
 * text for a small number — and a rule that reports those is a rule somebody
 * turns off. Whether the cell reads the axis at all admits no such argument.
 */
export function checkVariantsRendered(entry, cellSource) {
  const failures = [];
  const keys = Object.keys(entry.variants ?? {});
  if (keys.length === 0) return failures;

  const at = `entry "${entry.name}"`;
  if (typeof cellSource !== "string") {
    failures.push(
      `${at} declares variants and has no cell at src/catalog/cells/${entry.name}.tsx, so ` +
        `nothing renders them.`,
    );
    return failures;
  }

  for (const key of keys) {
    if (variantAccess(key).test(cellSource)) continue;
    failures.push(
      `${at} declares the variant "${key}" and its cell never reads it, so every value of ` +
        `"${key}" draws the same grid under a different heading. Render the axis or drop it.`,
    );
  }

  return failures;
}

/**
 * What a reader can do to a cell to reach the surface behind it.
 *
 * `hover` is the third and arrived later: the first two reach every surface
 * a press opens and none that a pointer resting opens, which is every hover
 * surface this base owns.
 */
export const OVERLAY_GESTURES = ["click", "right-click", "hover"];

/**
 * An entry whose states live inside a surface says so, and says which.
 *
 * The declaration is what makes the page and the gate agree: `CatalogEntry`
 * hints *open it* on exactly these cells, and `e2e/catalogue.spec.ts` opens
 * exactly these before measuring. Two lists would drift the first time one of
 * them was edited, which is the failure `NOT_A_PRIMITIVE` at the top of this
 * file already records for a set that *was* kept twice.
 *
 * Everything decidable from the declaration is decided here, in milliseconds;
 * whether the surface actually shows anything different is a browser's
 * question and stays in the browser.
 *
 * Two axes, because a surface can vary on either. `states` names the
 * states that live inside the surface; `variantBorne` names the one state
 * whose surface is the same in every state and differs by **variant
 * combination** — `Toast`, whose four tones were four identical *Open*
 * buttons. An overlay declares at least one of the two, and the rules below
 * are the ones that differ between them: `default` is forbidden in `states`
 * because it is the baseline the `long` and `overflow` rules measure against,
 * and permitted in `variantBorne` because that comparison has no baseline in
 * it — a surface is only ever compared against the same surface in another
 * combination.
 */
export function checkOverlay(entry) {
  const failures = [];
  const overlay = entry.overlay;
  if (!overlay) return failures;

  const at = `entry "${entry.name}"`;
  const declared = new Set(entry.states ?? []);
  const recorded = entry.undemonstrated ?? {};

  if (!OVERLAY_GESTURES.includes(overlay.open)) {
    failures.push(
      `${at} opens its surface with "${overlay.open}", which is not a gesture the gate can ` +
        `perform. One of: ${OVERLAY_GESTURES.join(", ")}.`,
    );
  }

  if (overlay.query !== undefined && (typeof overlay.query !== "string" || !overlay.query.trim())) {
    failures.push(
      `${at} declares an overlay query that is not a term. Drop it, or give the gate ` +
        `something to type.`,
    );
  }

  /**
   * `only` names the combinations that have a surface, and is held to the same
   * bargain every escape hatch here is: it must name axes and values the entry
   * actually declares, and it must exclude something. A clause that excludes
   * nothing is a clause somebody will widen next time instead of writing a
   * reason — the `PILLS` and `a11y-suppressions` rule, one surface over.
   */
  if (overlay.only !== undefined) {
    const axes = entry.variants ?? {};
    for (const [axis, allowed] of Object.entries(overlay.only)) {
      const values = axes[axis];
      if (!Array.isArray(values)) {
        failures.push(
          `${at} scopes its overlay to "${axis}", which is not a variant it declares. ` +
            `The scope is stale, not passing.`,
        );
        continue;
      }
      if (!Array.isArray(allowed) || allowed.length === 0) {
        failures.push(`${at} scopes its overlay to "${axis}" and names no value that carries it.`);
        continue;
      }
      for (const value of allowed) {
        if (!values.includes(value)) {
          failures.push(
            `${at} scopes its overlay to ${axis}=${value}, which that axis does not offer.`,
          );
        }
      }
      if (allowed.length >= values.length) {
        failures.push(
          `${at} scopes its overlay to every value of "${axis}", which excludes nothing. ` +
            `Drop the scope — the gate already opens every combination.`,
        );
      }
    }
  }

  const states = overlay.states ?? [];
  const borne = overlay.variantBorne;
  if (states.length === 0 && borne === undefined) {
    failures.push(
      `${at} declares an overlay and no states behind it. Drop the declaration: an entry ` +
        `whose states are all on the trigger has no surface to open.`,
    );
  }

  failures.push(...checkVariantBorne(entry, at, declared, recorded, states));

  for (const state of states) {
    if (!CATALOG_STATES.includes(state)) {
      failures.push(`${at} puts "${state}" behind its overlay, which is not a state.`);
      continue;
    }
    if (!declared.has(state)) {
      failures.push(
        `${at} puts "${state}" behind its overlay but does not declare it. There is no cell ` +
          `to open.`,
      );
    }
    // `default` is the baseline the `long` and `overflow` rules are measured
    // against, and it has to be like for like. Fold a whole open panel into it
    // and both rules become trivially satisfiable for every cell that is *not*
    // opened — `Select`'s narrow `overflow` trigger would clear
    // `elements !== base.elements` by forty list items it does not have.
    // It is also the one cell that shows the component at rest, which is worth
    // a look on its own: the first component ported under `component-port`
    // lost its glyph entirely while shut, and every gate passed.
    if (state === "default") {
      failures.push(
        `${at} puts "default" behind its overlay. It is the baseline the long and overflow ` +
          `rules measure against, and a baseline with a panel folded into it makes both of ` +
          `them true by accident.`,
      );
    }
    if (LIVE_ONLY_STATES.includes(state)) {
      failures.push(
        `${at} puts "${state}" behind its overlay, and no cell can demonstrate it either ` +
          `way — the catalogue labels it "try it" and the gate skips it.`,
      );
    }
    if (state in recorded) {
      failures.push(
        `${at} both opens "${state}" and records it as undemonstrated. One of the two is ` +
          `wrong: a surface the gate opens is a surface the gate can see.`,
      );
    }
  }

  return failures;
}

/**
 * The other axis a surface can vary on, and the four ways of getting it wrong.
 *
 * Split out rather than folded into the loop above because it is not a state
 * *in* the surface — it is the state at which the surface is opened, once per
 * combination — and every rule it needs is a different rule from the ones the
 * loop applies. Sharing the loop would have meant a conditional in front of
 * each of them.
 */
function checkVariantBorne(entry, at, declared, recorded, states) {
  const failures = [];
  const state = entry.overlay?.variantBorne;
  if (state === undefined) return failures;

  if (!CATALOG_STATES.includes(state)) {
    failures.push(`${at} opens "${state}" in every combination, which is not a state.`);
    return failures;
  }
  if (!declared.has(state)) {
    failures.push(
      `${at} opens "${state}" in every combination but does not declare it. There is no ` +
        `cell to open.`,
    );
  }
  if (LIVE_ONLY_STATES.includes(state)) {
    failures.push(
      `${at} opens "${state}" in every combination, and no cell can demonstrate it either ` +
        `way — the catalogue labels it "try it" and the gate skips it.`,
    );
  }
  if (state in recorded) {
    failures.push(
      `${at} both opens "${state}" in every combination and records it as undemonstrated. ` +
        `One of the two is wrong: a surface the gate opens is a surface the gate can see.`,
    );
  }
  // Once per gesture, and a state opened twice would be measured twice on two
  // different terms — folded into its grid by one rule and compared across
  // grids by the other. Nothing needs both, and a cell that did would be
  // saying its surface differs by state *and* by combination, which is two
  // claims and reads better as two states.
  if (states.includes(state)) {
    failures.push(
      `${at} puts "${state}" behind its overlay and also opens it in every combination. ` +
        `Pick one: the first compares it against this entry's other states, the second ` +
        `against the same state in the other combinations.`,
    );
  }
  // The rule that stops this passing by construction. A single grid has no
  // second combination to be held apart from, so the comparison is over a set
  // of one and true for anything — which is precisely the shape of failure
  // `undemonstrated` and `a11y-suppressions` are both written to refuse.
  const combinations = Object.values(entry.variants ?? {}).reduce(
    (total, values) => total * values.length,
    1,
  );
  if (combinations < 2) {
    failures.push(
      `${at} opens "${state}" in every combination and renders ${combinations}. There is ` +
        `nothing to hold apart — declare the variants the surface differs by, or drop this.`,
    );
  }

  return failures;
}

/**
 * How many single-word keywords an entry needs, not counting its own name.
 *
 * `catalog_search` scores an exact keyword at the keyword tier and a word of a
 * multi-word keyword a tier lower, so **a one-word query reaches an entry
 * at full strength only through a single-word keyword** — and one-word queries
 * are the ones people type. Measured on 2026-09-27 over 132 entries: five had
 * none at all, and 27 had fewer than three that were not their own name.
 *
 * The name does not count because the name tier already finds it: `Toolbar`
 * listing `toolbar` spent its only one-word keyword on the one query that did
 * not need it. Three rather than two because the step from two to three failed
 * seven more entries, every one of which had a plain word nobody had written —
 * `copy` for `CopyableValue`, `trend` for `Sparkline`, `steps` for `Stepper`.
 *
 * Two rules were measured and **not** adopted. A cap on phrases would fail
 * entries whose phrases are the right vocabulary (`time ago`, `drag and
 * drop`): a phrase is weaker at search, not wrong. And a floor on how many
 * entries share a word would fail 654 of 819 keywords — the unique word is
 * usually the perfect word for one component, and nothing can tell that apart
 * from a word nobody types.
 */
export const KEYWORD_FLOOR = 3;

export function checkKeywords(entry) {
  const own = entry.name.toLowerCase();
  const single = (entry.keywords ?? []).filter(
    (keyword) => !/\s/.test(keyword.trim()) && keyword.toLowerCase() !== own,
  );
  if (single.length >= KEYWORD_FLOOR) return [];
  return [
    `entry "${entry.name}" has ${single.length} single-word keyword(s) besides its own name, and ` +
      `needs ${KEYWORD_FLOOR}: a one-word search reaches an entry at full strength only through ` +
      `one. Add the plain words somebody who does not know its name would type.`,
  ];
}
