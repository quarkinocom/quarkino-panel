"use client";

import * as React from "react";

import { Kbd } from "@/components/ui/kbd";
import { hintGeometry, type HintGeometry, type HintRect } from "@/components/ui/toolbar-hint";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/cn";

export interface ToolbarItem {
  kind?: "item";
  /** Stable across renders; the React key, never shown. */
  key: string;
  /** The control's name. Already translated — the base supplies no words. */
  label: string;
  /** The glyph. Any node — a `lucide-react` icon, or a path of your own. */
  icon?: React.ReactNode;
  /**
   * Words in the control instead of a glyph, for one that reports what it is
   * currently set to — a paragraph-style menu reading "Heading 2". The name is
   * the words and then the `label` — "Heading 2 Paragraph style" — so it
   * contains what is on screen (WCAG 2.5.3); the hint still shows the `label`.
   */
  text?: React.ReactNode;
  /**
   * The chord as it is printed on the keyboard — `Ctrl+B`. Drawn by `Kbd`, and
   * deliberately not translated.
   */
  shortcut?: string;
  /**
   * The same chord in the syntax `aria-keyshortcuts` takes — `Control+B`,
   * `Meta+K`. Separate from `shortcut` because they genuinely differ: what is
   * printed is `⌘K` and what is announced is `Meta+K`.
   */
  keyshortcuts?: string;
  /**
   * Present makes this a toggle and sets `aria-pressed`. Absent leaves it a
   * one-shot action — a button that fires and forgets, carrying `aria-pressed`,
   * announces a state it does not have.
   */
  pressed?: boolean;
  disabled?: boolean;
  /** Optional, because a control that opens a menu is driven by the menu. */
  onSelect?: () => void;
  /**
   * Put the control this item renders inside something else — a menu trigger,
   * most of the time.
   *
   * The button stays the toolbar's: it keeps the roving tabindex, the hint
   * wiring and the arrow-key membership, and `render` only decides what wraps
   * it. Radix's `asChild` merges onto it rather than replacing it, so a
   * dropdown trigger composes instead of competing.
   */
  render?: (control: React.ReactElement) => React.ReactNode;
}

/**
 * A rule between two groups of controls.
 *
 * Inside the toolbar rather than between several of them, and that is the whole
 * reason `Toolbar` grew these: `role="toolbar"` promises **one** tab stop with
 * the arrows moving inside it, so a row split into five toolbars is five tab
 * stops and five separate hints. The ARIA pattern puts separators in the
 * toolbar for exactly this reason.
 */
export interface ToolbarSeparator {
  kind: "separator";
  key: string;
}

/**
 * Everything after it is pushed to the far end — undo and redo, usually.
 *
 * It draws nothing and occupies nothing: the push is a margin on the control
 * that follows it. A flexible element would have been the obvious way and is
 * wrong the moment the row is allowed to wrap — it eats the rest of its line,
 * and what follows starts the next line at the *beginning*, which is the
 * opposite of what was asked for.
 */
export interface ToolbarSpacer {
  kind: "spacer";
  key: string;
}

export type ToolbarEntry = ToolbarItem | ToolbarSeparator | ToolbarSpacer;

function isControl(entry: ToolbarEntry): entry is ToolbarItem {
  return entry.kind === undefined || entry.kind === "item";
}

export interface ToolbarProps extends Omit<React.ComponentPropsWithoutRef<"div">, "children"> {
  /**
   * The toolbar's own accessible name. Required with no default: `role="toolbar"`
   * is a landmark-ish grouping and an unnamed one is announced as "toolbar" and
   * nothing else, on a screen that may have several.
   */
  label: string;
  /** Controls, and the rules and gaps between them. */
  items: ToolbarEntry[];
  /**
   * The shared sliding hint. Off leaves the buttons named for assistive
   * technology and unlabelled on screen, which is only honest where every glyph
   * is unmistakable.
   * @default true
   */
  hint?: boolean;
  /**
   * Control size. `sm` is for a dense strip that belongs to something else — an
   * editor's own chrome — where `md` is the standalone default.
   * @default "md"
   */
  size?: "sm" | "md";
  /**
   * `bare` drops the border, background and rounding, for a toolbar sitting
   * inside a surface that already draws its own.
   * @default "boxed"
   */
  variant?: "boxed" | "bare";
  /**
   * Let the controls run onto a second line instead of scrolling. The hint
   * follows the line its control is on, so both work.
   * @default false
   */
  wrap?: boolean;
}

const NO_GEOMETRY: HintGeometry = { inlineStart: 0, inlineSize: 0, shift: 0, blockEnd: 0 };

function rectOf(element: Element | null): HintRect | null {
  if (!element) return null;
  const { left, right, top, bottom } = element.getBoundingClientRect();
  return { left, right, top, bottom };
}

/**
 * A row of controls that belong to one job, with one hint that slides between
 * them.
 *
 * **Why the hint is shared.** A tooltip per button is a tooltip that fades out
 * and back in every time the pointer crosses a 36-pixel gap, and a formatting
 * toolbar is nothing but 36-pixel gaps. `TooltipProvider` already softens that
 * with a shared delay — this is the same problem answered with continuity
 * instead of timing, and it is the better answer only where the triggers are
 * adjacent and their labels are one or two words. Anything longer belongs to
 * `Hint`, and anything that is not a row of peers belongs to `Tooltip`.
 *
 * **It is a toolbar, so it is one tab stop.** `role="toolbar"` with a roving
 * tabindex and the arrow keys moving inside it — and in a right-to-left panel
 * ArrowLeft moves *forward*, the same rule `TreeView` follows, read from the
 * element's own computed direction rather than the locale so a preview that
 * flips one cell flips with it.
 *
 * **The glyphs are the caller's.** The toolbar draws whatever node it is
 * handed and knows nothing about where it came from — which is what let the
 * base change its mind about icon packages without touching this file.
 */
export const Toolbar = React.forwardRef<HTMLDivElement, ToolbarProps>(function Toolbar(
  { label, items, hint = true, size = "md", variant = "boxed", wrap = false, className, ...props },
  forwardedRef,
) {
  // Everything below counts *controls*, not entries: a separator is not
  // somewhere the arrow keys can land, and the hint has no label for it.
  const controls = React.useMemo(() => items.filter(isControl), [items]);
  const [active, setActive] = React.useState<number | null>(null);
  const [geometry, setGeometry] = React.useState<HintGeometry>(NO_GEOMETRY);
  const [moving, setMoving] = React.useState(false);
  const [focused, setFocused] = React.useState(0);
  const base = React.useId();

  const rowRef = React.useRef<HTMLDivElement>(null);
  const stripRef = React.useRef<HTMLDivElement>(null);
  const buttonRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const labelRefs = React.useRef<(HTMLSpanElement | null)[]>([]);

  // A phone has no hover, and a tap on a toolbar button means "do the thing",
  // not "tell me what it is". The hint stays for focus, which is where a
  // keyboard user meets it.
  const coarse = useMediaQuery("(pointer: coarse)");

  const isRtl = React.useCallback(
    () => (rowRef.current ? getComputedStyle(rowRef.current).direction === "rtl" : false),
    [],
  );

  const show = React.useCallback(
    (index: number) => {
      const container = rectOf(rowRef.current);
      const strip = rectOf(stripRef.current);
      if (!container || !strip) return;

      const buttons = buttonRefs.current.map(rectOf);
      const labels = labelRefs.current.map(rectOf);
      if (buttons.some((rect) => !rect) || labels.some((rect) => !rect)) return;

      const next = hintGeometry(
        { container, strip, buttons: buttons as HintRect[], labels: labels as HintRect[] },
        index,
        isRtl(),
      );
      if (!next) return;

      // Sliding is what this component is for, but sliding *in from nowhere* is
      // not: the first hint of a visit would travel from a zero-width box at
      // the toolbar's edge. It arrives, and only then moves.
      setMoving(active !== null);
      setGeometry(next);
      setActive(index);
    },
    [active, isRtl],
  );

  const hide = React.useCallback(() => {
    setActive(null);
    setMoving(false);
  }, []);

  const step = (from: number, delta: number) => {
    for (let i = 1; i <= controls.length; i++) {
      const at = (from + delta * i + controls.length * i) % controls.length;
      if (!controls[at]?.disabled) return at;
    }
    return from;
  };

  // Where Tab lands. Normally the last control that had focus — but a disabled
  // control cannot take it, and a row whose remembered control is disabled has
  // no tab stop at all, which is a toolbar the keyboard cannot reach.
  const tabStop = controls[focused]?.disabled
    ? controls.findIndex((control) => !control.disabled)
    : focused;

  const focusAt = (index: number) => {
    setFocused(index);
    buttonRefs.current[index]?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    // Forward is ArrowRight in English and ArrowLeft in Persian. The keys move
    // along the inline axis, not along the screen.
    const rtl = isRtl();
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const backward = rtl ? "ArrowRight" : "ArrowLeft";

    // Home and End are a step from just outside each end, so the one rule that
    // skips disabled items covers them too.
    const move: Record<string, () => number> = {
      [forward]: () => step(focused, 1),
      [backward]: () => step(focused, -1),
      Home: () => step(controls.length - 1, 1),
      End: () => step(0, -1),
    };

    const next = move[event.key];
    if (next) {
      event.preventDefault();
      focusAt(next());
      return;
    }

    if (event.key === "Escape" && active !== null) hide();
  };

  // One counter over the whole row, advanced only by controls, so a separator
  // never consumes a hint label or an arrow-key stop.
  let control = -1;
  let afterSpacer = false;
  const renderEntries = () =>
    items.map((entry) => {
      if (entry.kind === "separator") {
        return (
          <span
            key={entry.key}
            role="separator"
            aria-orientation="vertical"
            className="toolbar-separator"
          />
        );
      }
      if (entry.kind === "spacer") {
        afterSpacer = true;
        return null;
      }

      const index = ++control;
      const pushed = afterSpacer;
      afterSpacer = false;
      const button = (
        <button
          type="button"
          ref={(node) => {
            buttonRefs.current[index] = node;
          }}
          className="toolbar-button"
          data-text={entry.text !== undefined}
          data-pushed={pushed || undefined}
          // One tab stop for the row. Arrow keys move inside it, which is what
          // `role="toolbar"` promises and what stops a twenty-button row from
          // costing twenty tabs on the way past.
          tabIndex={index === tabStop ? 0 : -1}
          // A control that shows words is named by them first and its label
          // after: the menu reading "Body" is "Body Paragraph style".
          // It was the label alone, and WCAG 2.5.3 is exactly that — a voice-
          // control user says the word they can see, and "click Body" reached
          // nothing. A glyph shows no words, so a glyph keeps its label.
          aria-label={entry.text === undefined ? entry.label : undefined}
          aria-labelledby={
            entry.text === undefined
              ? undefined
              : `${base}-${entry.key}-text ${base}-${entry.key}-label`
          }
          aria-pressed={entry.pressed}
          aria-keyshortcuts={entry.keyshortcuts}
          data-pressed={entry.pressed}
          disabled={entry.disabled}
          onClick={entry.onSelect}
          onFocus={() => {
            setFocused(index);
            if (hint && !entry.disabled) show(index);
          }}
          onBlur={(event) => {
            if (!event.currentTarget.closest(".toolbar")?.contains(event.relatedTarget)) hide();
          }}
          onPointerEnter={(event) => {
            if (hint && event.pointerType !== "touch" && !coarse && !entry.disabled) show(index);
          }}
        >
          {entry.text === undefined ? (
            entry.icon
          ) : (
            <>
              <span id={`${base}-${entry.key}-text`}>{entry.text}</span>
              <span id={`${base}-${entry.key}-label`} hidden>
                {entry.label}
              </span>
            </>
          )}
        </button>
      );

      return (
        <React.Fragment key={entry.key}>
          {entry.render ? entry.render(button) : button}
        </React.Fragment>
      );
    });

  return (
    <div
      {...props}
      ref={forwardedRef}
      className={cn("toolbar", className)}
      data-size={size}
      data-variant={variant}
      onPointerLeave={(event) => {
        props.onPointerLeave?.(event);
        if (event.pointerType !== "touch") hide();
      }}
    >
      {/*
        Always in the document, so its labels can be measured before the first
        hover — and clipped to nothing until one arrives, so a strip as wide as
        every label at once never adds scrollable overflow to the page.

        Hidden from assistive technology in its entirety. It holds every label
        laid end to end, and a screen reader that read it would announce the
        whole toolbar as one sentence; each button carries its own name.
      */}
      {hint && (
        <div
          aria-hidden
          className="toolbar-hint"
          data-shown={active !== null}
          data-moving={moving}
          style={
            {
              "--hint-start": `${geometry.inlineStart}px`,
              "--hint-size": `${geometry.inlineSize}px`,
              "--hint-shift": `${geometry.shift}px`,
              "--hint-block-end": `${geometry.blockEnd}px`,
            } as React.CSSProperties
          }
        >
          <div ref={stripRef} className="toolbar-hint-strip">
            {controls.map((item, index) => (
              <span
                key={item.key}
                ref={(node) => {
                  labelRefs.current[index] = node;
                }}
                className="toolbar-hint-label"
              >
                {item.label}
                {item.shortcut && <Kbd size="sm">{item.shortcut}</Kbd>}
              </span>
            ))}
          </div>
        </div>
      )}

      <div
        ref={rowRef}
        role="toolbar"
        aria-label={label}
        aria-orientation="horizontal"
        className="toolbar-row"
        data-wrap={wrap}
        onKeyDown={onKeyDown}
      >
        {renderEntries()}
      </div>
    </div>
  );
});
