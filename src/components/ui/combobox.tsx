"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { useTranslations } from "next-intl";
import * as React from "react";

import { usePortalContainer } from "@/components/ui/portal-container";
import { CHIP, ChipRemove } from "@/components/ui/chip-parts";
import {
  FIELD_EDGE_REST,
  FIELD_GROUP_EDGE_INVALID,
  FIELD_GROUP_FOCUS,
  READ_ONLY_SURFACE,
  useFormField,
  useFormFieldLabelId,
} from "@/components/ui/form-field";
import { LAYER_SURFACE } from "@/components/ui/layer-surface";
import { cn } from "@/lib/cn";
import { matchRange, matchScore } from "@/lib/search/normalise";
import {
  defaultRow,
  navigableRows,
  rowAfter,
  sameRow,
  scrollTopFor,
  type RowRef,
} from "./combobox-rows";

export interface ComboboxOption {
  value: string;
  label: string;
  /** A second line under the label. Optional; nothing else renders it. */
  description?: string;
  /**
   * Something other than text at the start of the row — a status dot, an icon,
   * an avatar.
   *
   * **The component draws it in the closed control too**, and that is the whole
   * reason it is a prop rather than something a caller prepends to the label.
   * Every source this was ported from kept a second copy of the icon inside the
   * trigger and a `find()` to choose it, which is one fact rendered twice and
   * free to disagree with itself; `SelectItem` gets the same guarantee from
   * Radix portalling `ItemText`, and this component has no such mechanism, so
   * it resolves the option out of the catalogue it already keeps.
   *
   * **It is hidden from the accessible name.** An avatar with an `alt` beside
   * the label makes the option announce "Ada Lovelace Ada Lovelace" — which is
   * exactly what the avatar source shipped. It is decoration, never the
   * message: invisible to a screen reader by construction and to a colour-blind
   * reader by hue, so the option's own words carry the meaning or nothing does.
   */
  adornment?: React.ReactNode;
  disabled?: boolean;
}

/**
 * A row at the foot of the list that does something instead of choosing
 * something — "create the thing you just typed".
 *
 * It is a row of the listbox rather than a button beneath it, and that is not a
 * styling choice. Focus never leaves the input in this component — the active
 * option is published through `aria-activedescendant` — so a `<button>` outside
 * the listbox is reachable by a mouse and by nothing else. As a row it is in
 * the arrow ring, Enter takes it, and it is announced with everything else.
 */
export interface ComboboxAction {
  /**
   * The row's own words, already translated.
   *
   * The base has no vocabulary for what is being created — an organisation, a
   * tag, a collection — and must not acquire one, so this is the caller's string
   * rather than a key in `messages/`.
   */
  label: string;
  /**
   * Handed what the operator had typed, so the form this opens can start
   * filled in with it. That is the difference between a create row and a link
   * to a create page.
   */
  onSelect: (query: string) => void;
  /** A leading glyph. Decoration, on `adornment`'s terms. */
  icon?: React.ReactNode;
}

/**
 * What the combobox hands a fetcher.
 *
 * This is the contract `schema-forms`' REFERENCE field is built on, so it is
 * deliberately small and deliberately not a query language.
 *
 * - `query` is what the operator typed, already debounced.
 * - `limit` is how many options this combobox will actually render. It is
 *   passed so the cap reaches the server instead of the caller fetching a
 *   thousand rows for us to throw away.
 * - `signal` aborts a superseded request. Without it, the response to keystroke
 *   three can land after the response to keystroke four and overwrite it — the
 *   defining bug of hand-rolled async selects.
 *
 * The caller turns this into whatever its resource needs. The base does not
 * know resource names, so it cannot build a `ListQuery` here; a REFERENCE field
 * would map it to `{ page: 1, pageSize: limit, filters: { q: query } }` and
 * hand that to the adapter.
 */
export interface ComboboxFetchArgs {
  query: string;
  limit: number;
  signal: AbortSignal;
}

export type ComboboxFetcher = (args: ComboboxFetchArgs) => Promise<ComboboxOption[]>;

interface ComboboxBaseProps {
  /** Synchronous options. Mutually exclusive with `fetcher`. */
  options?: ComboboxOption[];
  /** Asynchronous options. Mutually exclusive with `options`. */
  fetcher?: ComboboxFetcher;
  /**
   * A row at the foot of the list that acts rather than chooses. Absent by
   * default, and absent rather than disabled where a fork has nowhere to create
   * one — the rule the notification bell already follows.
   */
  action?: ComboboxAction;
  /**
   * Labels for values already held.
   *
   * A REFERENCE field editing an existing record has an id and no label — the
   * option it names may not be in any result set until someone searches for it.
   * The caller supplies what it knows here; anything unresolved renders as its
   * raw value rather than silently disappearing.
   */
  selectedOptions?: ComboboxOption[];
  placeholder?: string;
  /**
   * An accessible name for callers that render this outside a `FormField` —
   * a filter bar, a toolbar. A `placeholder` is not a name: it is the text
   * shown while the control is empty, and it goes away exactly when someone
   * might need to know what they are looking at.
   */
  "aria-label"?: string;
  /** How many options render before the list is capped. See AC 6. */
  maxVisibleOptions?: number;
  /** How long typing settles before the fetcher runs. Async only. */
  debounceMs?: number;
  /**
   * How many characters a search needs before the fetcher runs. Async only,
   * and 0 by default: a list a server answers in a few milliseconds
   * should answer an empty query too. A table of a million rows is the case
   * for 2 or 3, and then the list says how many to type rather than showing
   * nothing.
   */
  minChars?: number;
  disabled?: boolean;
  /**
   * The value is shown, not collected — `schema-forms`' second shape.
   *
   * Not `disabled`, which is a different claim and costs the tab stop of a
   * value somebody is meant to read. The control keeps its box, its chips and
   * its focus; the list never opens, nothing that only removes a selection is
   * drawn, and the input announces the state and refuses the keystroke.
   *
   * Omit it inside a `FormField` that already knows: the association hook
   * hands the state down, the same way `disabled` and `aria-invalid` arrive.
   */
  readOnly?: boolean;
  invalid?: boolean;
  className?: string;
}

type SingleProps = {
  multiple?: false;
  value: string | null;
  onValueChange: (value: string | null) => void;
};

type MultipleProps = {
  multiple: true;
  value: string[];
  onValueChange: (value: string[]) => void;
  /**
   * The most that may be chosen. Past it the unchosen options are
   * refused, and the list says why at its top; a chosen one can still be let
   * go.
   */
  max?: number;
  /**
   * How many chips are drawn before the rest collapse into one counted chip,
   * `+۳`, that opens the list — where every choice is still marked and can be
   * let go. Without it the field grows a row per few choices until it is
   * taller than the form it sits in.
   */
  maxVisibleChips?: number;
  /**
   * A readout of how many are chosen, `۳ از ۵ انتخاب شده`, under the field
   * and in its description.
   */
  showCount?: boolean;
};

export type ComboboxProps = ComboboxBaseProps & (SingleProps | MultipleProps);

type AsyncState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready" };

/** `loading-and-feedback`: show nothing under 200 ms, or a fast reply flickers. */
const INDICATOR_DELAY_MS = 200;

/**
 * A text input that filters a list — the ARIA 1.2 combobox pattern.
 *
 * Reach for it only where a select genuinely cannot serve: searching, loading
 * options from a server, choosing several, or an option that needs more than
 * one line of text. For a fixed list of words, `NativeSelect` is better and
 * costs nothing; for a fixed list that needs styling, `Select` is.
 *
 * Focus stays on the input the whole time. The active option is published
 * through `aria-activedescendant` rather than by moving focus, which is what
 * lets typing, Escape and Backspace keep working while the list is open.
 */
export function Combobox({
  options,
  fetcher,
  action,
  selectedOptions = [],
  placeholder,
  "aria-label": ariaLabel,
  maxVisibleOptions = 100,
  debounceMs = 250,
  minChars = 0,
  disabled,
  readOnly,
  invalid,
  className,
  ...selection
}: ComboboxProps) {
  const { multiple, value, onValueChange } = selection;
  const max = selection.multiple ? selection.max : undefined;
  const maxVisibleChips = selection.multiple ? selection.maxVisibleChips : undefined;
  const showCount = selection.multiple ? selection.showCount : false;
  const t = useTranslations("combobox");
  // `combobox` is a role ARIA defines `aria-readonly` on, so the state can be
  // announced from the element that holds the value rather than from a
  // described note.
  const field = useFormField({ role: "combobox" });
  // The list opens in a Radix popover, which is a `dialog`, so it is named:
  // after the field it belongs to where there is one, and after what it holds
  //. `PopoverContent` does this itself; this list is on the primitive,
  // because focus has to stay on the input.
  const fieldLabelId = useFormFieldLabelId();
  const listNameId = React.useId();
  const countId = React.useId();
  const container = usePortalContainer();

  /**
   * Resolved here rather than beside `isDisabled` in the render section
   * because `onKeyDown` needs it: read-only refuses keys, and a handler
   * written above the flag would be reading a different one.
   */
  const isReadOnly = readOnly ?? Boolean(field["aria-readonly"]);

  const inputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLUListElement>(null);
  /**
   * Whether the active row was last moved by a key.
   *
   * The list follows the keyboard and never the pointer. A pointer that has
   * reached a row is already looking at it, and scrolling under it would move
   * the next row out from under the cursor — which is a list that fights the
   * hand holding it.
   */
  const movedByKey = React.useRef(false);
  const listboxId = React.useId();
  const optionDomId = (optionValue: string) => `${listboxId}-${optionValue}`;
  const actionDomId = `${listboxId}-action`;
  const rowDomId = (row: RowRef) => (row.kind === "action" ? actionDomId : optionDomId(row.value));

  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  // Stored with the query it was chosen under. Comparing the two is what makes
  // "reset to the first match when the filter changes, but keep my arrow-key
  // position while it does not" fall out without an effect correcting state
  // after the fact.
  const [active, setActive] = React.useState<{ query: string; row: RowRef } | null>(null);

  const [fetched, setFetched] = React.useState<ComboboxOption[]>([]);
  const [asyncState, setAsyncState] = React.useState<AsyncState>({ status: "idle" });
  const [showIndicator, setShowIndicator] = React.useState(false);

  const isAsync = Boolean(fetcher);
  const selectedValues = React.useMemo(
    () => (multiple ? value : value === null ? [] : [value]),
    [multiple, value],
  );

  // Labels survive the result set that produced them. Pick "Bravo" from one
  // search, type something else, and the chip must still say Bravo rather than
  // reverting to the raw id — but the options array it came from is gone.
  //
  // Written from the selection handler, never during render: a ref mutated
  // while rendering is torn in half by a concurrent re-render.
  const [remembered, setRemembered] = React.useState<Record<string, string>>({});

  const catalogue = React.useMemo(() => {
    const map = new Map<string, ComboboxOption>();
    for (const [value, label] of Object.entries(remembered)) map.set(value, { value, label });
    // Live sources win: a label the server has just re-stated is fresher than
    // one we remembered.
    for (const option of [...(options ?? []), ...fetched, ...selectedOptions]) {
      map.set(option.value, option);
    }
    return map;
  }, [remembered, options, fetched, selectedOptions]);

  // An unresolved value renders as itself. Better a visible id than a chip that
  // silently vanishes because nobody told us its name.
  const resolve = (optionValue: string): ComboboxOption =>
    catalogue.get(optionValue) ?? { value: optionValue, label: optionValue };

  /* ---- Options ------------------------------------------------------- */

  // A fetcher filters server-side; filtering its results again would hide rows
  // it deliberately returned, and re-ordering them would overrule the ranking
  // the server already did.
  const matched = React.useMemo(() => {
    const source = isAsync ? fetched : (options ?? []);
    if (isAsync || query.trim() === "") return source;
    // The normaliser, not `toLocaleLowerCase().includes()`. Lowercasing does
    // nothing for Persian, where the same word arrives spelled with an Arabic
    // yeh or kaf, or with a ZWNJ that the person searching did not type — and
    // an operator who gets nothing back reads it as a broken box rather than
    // as a spelling difference. The palette and this share one normaliser,
    // because two search fields in one panel disagreeing about whether مي
    // matches می is worse than either being wrong on its own.
    //
    // Ranked, and stably: the whole label, then its start, then
    // anywhere in it, then a match in the description alone. Source order
    // holds within a tier, which is what `Array.prototype.sort` guarantees.
    const rank = (option: ComboboxOption) => {
      const label = matchScore(option.label, query);
      if (label > 0) return label + 1;
      return option.description && matchScore(option.description, query) > 0 ? 1 : 0;
    };
    return source
      .map((option) => ({ option, score: rank(option) }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .map(({ option }) => option);
  }, [isAsync, fetched, options, query]);

  const visible = matched.slice(0, maxVisibleOptions);
  const hiddenCount = matched.length - visible.length;
  // At the cap, an option not already chosen is refused; a chosen one can
  // still be let go, which is the only way back under it.
  const full = max !== undefined && selectedValues.length >= max;
  const refused = (option: ComboboxOption) =>
    Boolean(option.disabled) || (full && !selectedValues.includes(option.value));
  const enabled = visible.filter((option) => !refused(option));

  // The arrow ring, which is no longer "the enabled options": the action row is
  // in it too, and the wrap-around across that boundary lives in
  // `combobox-rows` where a test can reach it. Derived rather than memoised —
  // it is at most `maxVisibleOptions` strings and it is read once per render,
  // so a memo here would cost a dependency array and buy nothing.
  const rows = navigableRows(
    enabled.map((option) => option.value),
    Boolean(action),
  );

  /* ---- Async --------------------------------------------------------- */

  const runFetch = React.useCallback(
    (search: string) => {
      if (!fetcher) return () => {};
      const controller = new AbortController();
      setAsyncState({ status: "loading" });
      fetcher({ query: search, limit: maxVisibleOptions, signal: controller.signal })
        .then((result) => {
          if (controller.signal.aborted) return;
          setFetched(result);
          setAsyncState({ status: "ready" });
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          // The normalised AppError carries `message`; anything else is a
          // programming fault and still needs saying out loud.
          const message =
            typeof error === "object" && error !== null && "message" in error
              ? String((error as { message: unknown }).message)
              : t("error");
          setAsyncState({ status: "error", message });
        });
      return () => controller.abort();
    },
    [fetcher, maxVisibleOptions, t],
  );

  const tooShort = isAsync && query.trim().length < minChars;
  React.useEffect(() => {
    if (!isAsync || !open || tooShort) return;
    let abort: (() => void) | undefined;
    const timer = setTimeout(() => {
      abort = runFetch(query);
    }, debounceMs);
    // Both halves matter: clearing the timer drops a request never made, and
    // aborting kills one already in flight. Skipping either lets a stale reply
    // land on top of a fresher one.
    return () => {
      clearTimeout(timer);
      abort?.();
    };
  }, [isAsync, open, query, debounceMs, runFetch, tooShort]);

  // The indicator waits 200 ms so a fast reply stays silent. The previous
  // results stay on screen while it runs — `loading-and-feedback` is explicit
  // that a refreshing value keeps its old value visible.
  React.useEffect(() => {
    if (asyncState.status !== "loading") return;
    const timer = setTimeout(() => setShowIndicator(true), INDICATOR_DELAY_MS);
    return () => {
      clearTimeout(timer);
      setShowIndicator(false);
    };
  }, [asyncState.status]);

  /* ---- Selection ----------------------------------------------------- */

  const isSelected = (optionValue: string) => selectedValues.includes(optionValue);

  const toggle = (option: ComboboxOption) => {
    const optionValue = option.value;
    setRemembered((previous) =>
      previous[optionValue] === option.label
        ? previous
        : { ...previous, [optionValue]: option.label },
    );
    if (multiple) {
      const next = isSelected(optionValue)
        ? selectedValues.filter((v) => v !== optionValue)
        : [...selectedValues, optionValue];
      (onValueChange as MultipleProps["onValueChange"])(next);
      setQuery("");
    } else {
      (onValueChange as SingleProps["onValueChange"])(isSelected(optionValue) ? null : optionValue);
      setOpen(false);
      setQuery("");
    }
  };

  const runAction = () => {
    if (!action) return;
    // The query goes out before it is cleared, and the list closes: whatever
    // this opens — a dialog, a route — is now the thing being looked at, and a
    // listbox still hanging over it is a second focus surface for one task.
    action.onSelect(query);
    setOpen(false);
    setQuery("");
  };

  const remove = (optionValue: string) => {
    if (multiple) {
      (onValueChange as MultipleProps["onValueChange"])(
        selectedValues.filter((v) => v !== optionValue),
      );
    } else {
      (onValueChange as SingleProps["onValueChange"])(null);
    }
    inputRef.current?.focus();
  };

  const clearAll = () => {
    if (multiple) (onValueChange as MultipleProps["onValueChange"])([]);
    else (onValueChange as SingleProps["onValueChange"])(null);
    setQuery("");
    inputRef.current?.focus();
  };

  /* ---- Keyboard ------------------------------------------------------ */

  // Derived rather than stored and then corrected. Filtering can remove the
  // active option at any keystroke, and an aria-activedescendant pointing at an
  // id that is no longer in the DOM announces as silence — deriving it means
  // there is no window in which the two disagree.
  const activeRow = open
    ? ((active?.query === query ? rows.find((row) => sameRow(row, active.row)) : undefined) ??
      defaultRow(rows))
    : null;

  /** The active row when it is an option, which is what selection acts on. */
  const activeOption =
    activeRow?.kind === "option"
      ? (enabled.find((option) => option.value === activeRow.value) ?? null)
      : null;

  const activeDescendantId = activeRow ? rowDomId(activeRow) : null;

  /**
   * The active row, brought into view — by moving the list's own `scrollTop`
   * and nothing else.
   *
   * `Combobox` did not do this at all: twelve ArrowDowns into a four-hundred
   * row list left the highlight below the panel with `scrollTop` at zero, so
   * the operator saw nothing move and `aria-activedescendant` named a row
   * nobody could see. The ARIA combobox pattern requires the referenced option
   * to be scrolled into view, and the row that acts made it urgent: `End` is
   * how it is reached.
   *
   * `scrollIntoView` is deliberately not used. The panel is `position: fixed`,
   * so asking the platform to reveal a row asks every scrollable ancestor to
   * move, and the page behind the popover is one of them.
   */
  React.useEffect(() => {
    if (!open || !activeDescendantId || !movedByKey.current) return;
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>(`[id="${CSS.escape(activeDescendantId)}"]`);
    if (!list || !row) return;
    const listBox = list.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    list.scrollTop = scrollTopFor(
      { start: listBox.top, end: listBox.bottom },
      { start: rowBox.top, end: rowBox.bottom },
      list.scrollTop,
    );
  }, [open, activeDescendantId]);

  const setActiveRow = (row: RowRef | null, byKey = true) => {
    movedByKey.current = byKey;
    setActive(row === null ? null : { query, row });
  };

  const move = (delta: number) => setActiveRow(rowAfter(rows, activeRow, delta));

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    // Read-only refuses every key that would open the list or change the
    // selection — Backspace included, which is the one an operator already
    // typing reaches for. `aria-readonly` announces; it does not refuse.
    if (isReadOnly) return;

    if (!open && ["ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      setOpen(true);
      return;
    }

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        move(1);
        break;
      case "ArrowUp":
        event.preventDefault();
        move(-1);
        break;
      case "Home":
        if (!open) return;
        event.preventDefault();
        setActiveRow(rows[0] ?? null);
        break;
      case "End":
        if (!open) return;
        event.preventDefault();
        setActiveRow(rows[rows.length - 1] ?? null);
        break;
      case "Enter": {
        if (!open || !activeRow) return;
        // Only swallow the key when it actually did something, so Enter still
        // submits the form from a combobox with nothing highlighted.
        event.preventDefault();
        if (activeRow.kind === "action") runAction();
        else if (activeOption) toggle(activeOption);
        break;
      }
      case "Escape":
        if (open) {
          event.preventDefault();
          setOpen(false);
        } else if (query !== "") {
          event.preventDefault();
          setQuery("");
        }
        break;
      case "Backspace": {
        // The fast path for undoing a selection. The chips' own remove buttons
        // are focusable too; this is for the operator already typing.
        const last = selectedValues.at(-1);
        if (query === "" && last !== undefined) {
          event.preventDefault();
          remove(last);
        }
        break;
      }
      default:
        break;
    }
  };

  /* ---- Render -------------------------------------------------------- */

  const isInvalid = invalid ?? Boolean(field["aria-invalid"]);
  const isDisabled = disabled ?? Boolean(field.disabled);
  const [firstValue] = selectedValues;
  const singleSelected = !multiple && firstValue !== undefined ? resolve(firstValue) : null;
  const singleAdornment = open ? null : (singleSelected?.adornment ?? null);

  return (
    <PopoverPrimitive.Root
      open={open && !isDisabled && !isReadOnly}
      // Closing always discards the query, however it closed — Escape, an
      // outside click, or a selection. Keeping it meant reopening the field
      // showed yesterday's search still filtering the list.
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverPrimitive.Anchor asChild>
        <div
          className={cn(
            /* `min-h-11` **unconditionally**, and it is not the coarse-pointer
               floor wearing the same number. Every field in this panel
               is 44px tall — `Input`, `Select`, `NativeSelect`, `DatePicker`
               all say `h-11` — and this control has to stand in a form beside
               them. A minimum rather than a height because it is the one field
               that grows: the chips wrap, and a second row of them makes it
               taller. Putting it behind `pointer-coarse:` would make the field
               36px on a desktop and out of line with every neighbour, which is
               a regression rather than the cleanup it would look like. */
            "rounded-control flex min-h-11 w-full flex-wrap items-center gap-1.5 border bg-transparent px-3 py-1.5",
            "shadow-theme-xs text-sm transition",
            /*
             * `FIELD_BOX`'s ring and edge, spelled with `focus-within:`, because
             * this is a field box whose focus lands on a *child*: the text
             * input inside the chip row. It was first written as a twin out here rather
             * than declare it. It was declared once four copies existed, and
             * `form-field.tsx` records why.
             *
             * The invalid half is the part that was missing. It said
             * `border-danger` alone, like `NativeSelect`, `Select` and
             * `DatePicker` did before this — so focusing an invalid field put
             * the border and ring back to `primary` and it stopped looking
             * wrong exactly while somebody was in it fixing it.
             */
            FIELD_GROUP_FOCUS,
            isInvalid ? FIELD_GROUP_EDGE_INVALID : FIELD_EDGE_REST,
            // Sunken rather than faded, for the same reason as the label in
            // `FormField`: the chips inside are the only record of what is
            // selected, and halving their opacity put them at 2.93:1 while
            // saying nothing an operator could not already see from the
            // cursor. Disabled means "you cannot change this", not "you
            // cannot read it".
            isDisabled && "bg-surface-sunken cursor-not-allowed",
            // Not a fade, and not the disabled treatment either: the same
            // surface every read-only field in the panel wears, plus the
            // pointer that stops offering a list this control will not open.
            isReadOnly && READ_ONLY_SURFACE,
            isReadOnly && "cursor-default",
            className,
          )}
          onPointerDown={(event) => {
            // Clicking the padding should focus the input, but clicking a chip's
            // remove button must not reopen the list under the operator.
            if (isDisabled || isReadOnly) return;
            if ((event.target as HTMLElement).closest("button")) return;
            if (event.target !== event.currentTarget && event.target !== inputRef.current) return;
            // Only when the pointer landed on the padding, and then it is not
            // optional. This `<div>` is not focusable, so the default action of
            // a pointerdown on it is to *take* focus off whatever had it — and
            // that runs after this handler, undoing the `focus()` below. The
            // list then opened with `document.activeElement` on `<body>`, where
            // `aria-activedescendant` is not honoured and no arrow, Enter or
            // Escape reaches the input: an open listbox that announces nothing
            // and answers nothing, closable only by clicking elsewhere.
            //
            // Not on the input itself, where the same default action is the
            // caret. Taking it away there would stop a click placing the cursor
            // or dragging a selection across the query somebody is editing.
            if (event.target === event.currentTarget) event.preventDefault();
            inputRef.current?.focus();
            setOpen(true);
          }}
        >
          {/* The chosen option's adornment, in the control it was chosen into.
              Only while closed, because open the input holds the query and an
              icon for one value beside a search for another is a lie about what
              is in the box — the same reason the input swaps its own value.

              `pointer-events-none` because the anchor opens the list only when
              the pointer landed on the anchor itself or on the input; without
              it this span is a dead strip at the start of the control that no
              gate can see. */}
          {singleAdornment && (
            <span
              aria-hidden="true"
              className="text-foreground-muted pointer-events-none flex shrink-0 items-center"
            >
              {singleAdornment}
            </span>
          )}

          {multiple &&
            (maxVisibleChips === undefined
              ? selectedValues
              : selectedValues.slice(0, maxVisibleChips)
            ).map((selected) => {
              const option = resolve(selected);
              return (
                <span key={selected} className={CHIP}>
                  {option.adornment != null && (
                    <span aria-hidden="true" className="flex shrink-0 items-center">
                      {option.adornment}
                    </span>
                  )}
                  {option.label}
                  {/* Absent, not disabled. `schema-forms`: a control that
                      exists only to mutate is not drawn on a field the form
                      will not accept a mutation for — a greyed-out cross is
                      still an offer, and one already refused. */}
                  {!isReadOnly && (
                    <ChipRemove
                      disabled={isDisabled}
                      label={t("remove", { label: option.label })}
                      onClick={() => remove(selected)}
                    />
                  )}
                </span>
              );
            })}

          {/* The rest, counted, as a button that opens the list: every choice
              is marked there and can be let go, so collapsing them hides no
              control that is not one keystroke away. */}
          {multiple && maxVisibleChips !== undefined && selectedValues.length > maxVisibleChips && (
            <button
              type="button"
              disabled={isDisabled}
              onClick={() => {
                if (isReadOnly) return;
                inputRef.current?.focus();
                setOpen(true);
              }}
              className="bg-surface-raised text-theme-xs text-foreground rounded-control focus-visible:outline-ring flex min-h-(--target-min) items-center px-2 font-medium tabular-nums focus-visible:outline-2 focus-visible:outline-offset-1"
            >
              {t("more-chosen", { count: selectedValues.length - maxVisibleChips })}
            </button>
          )}

          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-label={ariaLabel}
            autoComplete="off"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeDescendantId ?? undefined}
            {...field}
            aria-describedby={
              [field["aria-describedby"], showCount ? countId : undefined]
                .filter(Boolean)
                .join(" ") || undefined
            }
            disabled={isDisabled}
            // Both, and deliberately: the attribute is what stops the
            // keystroke reaching the field at all, and the ARIA state is what
            // a screen reader is given for an element whose role was set
            // explicitly — a host-language attribute cannot be relied on to
            // map through an author-supplied `role`.
            readOnly={isReadOnly || undefined}
            aria-readonly={isReadOnly || undefined}
            // While closed the input holds the chosen label, because that is
            // the field's value and a screen reader announces the value. Left
            // in the placeholder it looked right and announced "blank" — the
            // control read as empty to exactly the person who could not see it
            // was full. Typing replaces it; closing restores it.
            value={open ? query : (singleSelected?.label ?? "")}
            placeholder={
              multiple && selectedValues.length > 0 ? undefined : (placeholder ?? t("placeholder"))
            }
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            onKeyDown={onKeyDown}
            className={cn(
              "text-foreground min-h-(--target-min) min-w-24 flex-1 bg-transparent py-1 text-sm outline-none",
              "placeholder:text-foreground-subtle disabled:cursor-not-allowed",
            )}
          />

          {selectedValues.length > 0 && !isDisabled && !isReadOnly && (
            <button
              type="button"
              aria-label={t("clear")}
              onClick={clearAll}
              className="text-foreground-subtle hover:text-foreground focus-visible:outline-ring rounded-control tap-area flex size-(--target-min) shrink-0 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-1"
            >
              <svg aria-hidden="true" className="h-3.5 w-3.5" viewBox="0 0 12 12" fill="none">
                <path
                  d="M3 3l6 6M9 3l-6 6"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          )}
        </div>
      </PopoverPrimitive.Anchor>

      <PopoverPrimitive.Portal container={container}>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={6}
          collisionPadding={8}
          // Focus must stay on the input: aria-activedescendant only works while
          // the element publishing it still has focus.
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          aria-labelledby={[fieldLabelId, listNameId].filter(Boolean).join(" ")}
          className={cn(
            LAYER_SURFACE,
            // Its own: a menu's padding, a column because the rows sit above a
            // footer, and `overflow-hidden` so the list clips inside the corners
            // the ground just drew.
            "flex flex-col overflow-hidden p-1.5",
            "w-(--radix-popover-trigger-width)",
            // Two ceilings at once: never taller than 22rem, and never taller
            // than the room Radix measured. A fixed cap alone made a five-row
            // list scroll for no reason; the measured height alone would let a
            // long list fill the entire window.
            // design-system-escape: a min() of our cap and a height Radix
            // measures at runtime; no token can hold a value only the popper
            // knows.
            "max-h-[min(22rem,var(--radix-popover-content-available-height))]",
          )}
        >
          <span id={listNameId} hidden>
            {t("options")}
          </span>
          {asyncState.status === "error" ? (
            <div className="text-theme-sm p-3">
              <p className="text-danger-strong">{asyncState.message}</p>
              <button
                type="button"
                onClick={() => runFetch(query)}
                className="border-border-strong text-theme-xs text-foreground-muted hover:text-foreground focus-visible:outline-ring rounded-control mt-2 border px-3 py-1.5 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {t("retry")}
              </button>
            </div>
          ) : (
            <>
              {showIndicator && (
                <p aria-hidden="true" className="text-theme-xs text-foreground-subtle px-3 py-2">
                  {t("loading")}
                </p>
              )}

              {/* For a fetcher, "nothing" is only true once a search has come
                  back. Showing it during the debounce window flashes "no
                  results" at an operator who has not finished typing.

                  Above the list rather than below it: with an `action` the
                  listbox is not empty even when nothing matched, and a create
                  row sitting above the sentence that explains why it is the
                  only row reads as the first result. */}
              {/* Why the rest of the list is refused, above it rather than
                  after it: at the cap every unchosen row is disabled, and a
                  list of greyed rows with no sentence reads as broken. */}
              {full && (
                <p className="text-theme-xs text-foreground-muted px-3 py-2">
                  {t("max-reached", { max: max ?? 0 })}
                </p>
              )}
              {tooShort && (
                <p className="text-theme-sm text-foreground-subtle px-3 py-6 text-center">
                  {t("min-chars", { count: minChars })}
                </p>
              )}
              {!tooShort &&
                visible.length === 0 &&
                (isAsync ? asyncState.status === "ready" : true) && (
                  <p className="text-theme-sm text-foreground-subtle px-3 py-6 text-center">
                    {query.trim() === "" ? t("empty") : t("no-results", { query: query.trim() })}
                  </p>
                )}

              <ul
                ref={listRef}
                id={listboxId}
                role="listbox"
                aria-multiselectable={multiple || undefined}
                aria-busy={asyncState.status === "loading" || undefined}
                // min-h-0 so the list, not the popover, is what scrolls — a
                // flex child refuses to shrink past its content without it, and
                // the capped-count footer would be pushed out of view.
                className="min-h-0 flex-1 overflow-y-auto"
              >
                {visible.map((option) => {
                  const selected = isSelected(option.value);
                  return (
                    <li
                      key={option.value}
                      id={optionDomId(option.value)}
                      role="option"
                      aria-selected={selected}
                      aria-disabled={refused(option) || undefined}
                      // Pointer, not click: the input must not lose focus, and
                      // mousedown fires before the blur that would close us.
                      onPointerDown={(event) => {
                        event.preventDefault();
                        if (!refused(option)) toggle(option);
                      }}
                      onPointerEnter={() =>
                        !refused(option) &&
                        setActiveRow({ kind: "option", value: option.value }, false)
                      }
                      className={cn(
                        "rounded-control relative flex cursor-default items-center gap-2 py-2 ps-9 pe-3 text-start transition-colors select-none",
                        "text-theme-sm text-foreground-muted font-medium",
                        option.value === activeOption?.value && "bg-surface-raised text-foreground",
                        refused(option) && "pointer-events-none opacity-50",
                      )}
                    >
                      {selected && (
                        <span className="text-primary-strong absolute start-3 top-2.5">
                          <svg
                            aria-hidden="true"
                            className="h-3.5 w-3.5"
                            viewBox="0 0 14 12"
                            fill="none"
                          >
                            <path
                              d="M12 1.5L5 10L2 6.5"
                              stroke="currentColor"
                              strokeWidth="1.75"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                      )}
                      {option.adornment != null && (
                        <span aria-hidden="true" className="flex shrink-0 items-center">
                          {option.adornment}
                        </span>
                      )}
                      {/* `min-w-0` or the text column is a flex item sized to
                          its own content, and a long label widens the row
                          instead of wrapping inside it. No `truncate`: an
                          option here can carry a description, and a row that
                          clips the only sentence explaining it is worse than a
                          row two lines tall. */}
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span>
                          <Highlighted text={option.label} query={query} />
                        </span>
                        {option.description && (
                          <span className="text-theme-xs text-foreground-subtle font-normal">
                            {option.description}
                          </span>
                        )}
                      </span>
                    </li>
                  );
                })}

                {/* In the listbox rather than under it, because it is in the
                    arrow ring and `aria-activedescendant` may only name a
                    descendant of the element publishing it. `aria-selected` is
                    false and stays false: this row is not a value, it is a way
                    out of a list that does not contain the one you wanted. */}
                {action && (
                  <li
                    id={actionDomId}
                    role="option"
                    aria-selected={false}
                    onPointerDown={(event) => {
                      event.preventDefault();
                      runAction();
                    }}
                    onPointerEnter={() => setActiveRow({ kind: "action" }, false)}
                    className={cn(
                      "border-border-strong rounded-control mt-1 flex cursor-default items-center gap-2 border-t py-2 ps-3 pe-3 text-start transition-colors select-none",
                      "text-theme-sm text-foreground-muted font-medium",
                      activeRow?.kind === "action" && "bg-surface-raised text-foreground",
                    )}
                  >
                    {action.icon != null && (
                      <span aria-hidden="true" className="flex shrink-0 items-center">
                        {action.icon}
                      </span>
                    )}
                    <span className="min-w-0 flex-1">{action.label}</span>
                  </li>
                )}
              </ul>

              {/* Never truncate silently — a capped list that says nothing reads
                  as a complete list that is missing the row you wanted. */}
              {hiddenCount > 0 && (
                <p className="border-border-strong text-theme-xs text-foreground-subtle border-t px-3 py-2">
                  {t("capped", { shown: visible.length, total: matched.length })}
                </p>
              )}
            </>
          )}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>

      {/* In the field's description, so it is read with the field; drawn
          under it, where a chip row that has collapsed still says how many. */}
      {showCount && (
        <p id={countId} className="text-theme-xs text-foreground-subtle mt-1.5 tabular-nums">
          {max === undefined
            ? t("chosen", { count: selectedValues.length })
            : t("chosen-of", { count: selectedValues.length, max })}
        </p>
      )}

      {/* The list is drawn, so it is not announced on arrival. This says what
          changed without moving focus. */}
      <span aria-live="polite" className="sr-only">
        {open && asyncState.status !== "loading" ? t("count", { count: matched.length }) : ""}
      </span>
    </PopoverPrimitive.Root>
  );
}

/**
 * The label with the part the query matched marked.
 *
 * One `<mark>` around the matched span of the **original** text, found by
 * `matchRange` through the same fold the filter uses, so a query typed with
 * an Arabic yeh marks the Persian letter it matched. Three text runs and no
 * more: a mark per character would put each Persian letter in its own
 * element, and a letter alone in an element cannot join its neighbour. The
 * mark changes the background and nothing about the font, so the run is
 * shaped across its edges.
 */
function Highlighted({ text, query }: { text: string; query: string }) {
  const range = query.trim() === "" ? null : matchRange(text, query);
  if (!range) return <>{text}</>;
  const [start, end] = range;
  return (
    <>
      {text.slice(0, start)}
      <mark className="bg-primary-subtle text-foreground rounded-mark">
        {text.slice(start, end)}
      </mark>
      {text.slice(end)}
    </>
  );
}
