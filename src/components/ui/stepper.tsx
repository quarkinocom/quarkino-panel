"use client";

import { Check, ChevronLeft, ChevronRight, TriangleAlert } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  clampStep,
  highWater,
  isReachable,
  stepAdvance,
  stepAt,
  stepState,
  type StepperReach,
  type StepperStepState,
} from "@/components/ui/stepper-reach";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { m } from "@/lib/motion";

/** The four ways of drawing the sequence. */
export type StepperTreatment = "rail" | "inline" | "bar" | "vertical";

export type { StepperReach, StepperStepState };

export interface StepperStep {
  id: string;
  /** Already translated. The base names no step. */
  label: string;
  description?: string;
  /**
   * A glyph for the step, already an element.
   *
   * An element rather than a component type, so this file — and every fork
   * that reads it — takes no icon library through its own props. It is drawn
   * only while the step is neither done nor invalid: a tick and a warning are
   * the two things that must not be ambiguous.
   */
  icon?: React.ReactNode;
  /**
   * Something in this step needs attention. Drawn in the danger tone, named in
   * words, and it outranks `current` — a step you are standing on with errors
   * in it is still the step with errors in it.
   */
  invalid?: boolean;
}

export interface StepperProps extends Omit<React.ComponentPropsWithoutRef<"div">, "onChange"> {
  steps: StepperStep[];
  /** The `id` of the step being shown. */
  current: string;
  onCurrentChange: (id: string) => void;
  treatment?: StepperTreatment;
  /**
   * How far forward a marker may be pressed. Default `visited` — back to
   * anywhere you have been, forward exactly one step, which is what Next does.
   */
  reach?: StepperReach;
  /**
   * Names the sequence, since an unlabelled list of four words is not one.
   * Required, the way `StatusSteps` and `Carousel` require theirs.
   */
  label: string;
  /**
   * The `id` of the furthest step reached, where the caller keeps that itself —
   * a wizard resumed from a saved draft knows how far the operator got last
   * time, and this component cannot.
   *
   * Left off, it is tracked here as a high-water mark that only grows, so
   * stepping back to review does not un-complete the steps behind you.
   */
  furthest?: string;
  /** Something is in flight. Every control disables, the way `Button loading` does. */
  busy?: boolean;
  /**
   * Controls for the inline-end of the footer, beside Next.
   *
   * Where the last step's real action goes — Publish, Create, Invite. The base
   * ships no such button, and no Reset: two of the four sources drew a Reset
   * that throws away everything the operator typed, with nothing guarding it.
   */
  actions?: React.ReactNode;
  /** The current step's content. */
  children: React.ReactNode;
}

/** The pairing rule the rest of the base uses: a tint takes the `-strong` foreground. */
const markerTone: Record<StepperStepState, string> = {
  done: "border-success/40 bg-success-subtle text-success-strong",
  current: "border-primary bg-primary text-on-primary",
  upcoming: "border-border bg-surface text-foreground-subtle",
  invalid: "border-danger/40 bg-danger-subtle text-danger-strong",
};

const labelTone: Record<StepperStepState, string> = {
  done: "text-foreground",
  current: "text-foreground font-semibold",
  upcoming: "text-foreground-subtle",
  invalid: "text-danger-strong font-semibold",
};

/** The connector behind a step you have finished, in the tick's colour rather than the brand's. */
const connectorTone = (state: StepperStepState) =>
  state === "done" ? "bg-success/60" : "bg-border";

/**
 * A sequence of steps the **operator** moves through, with the content of the
 * step they are on and the controls that move them.
 *
 * **It is not `StatusSteps`, and the difference is who owns `current`.**
 * `StatusSteps` reports a state machine the server drives: its `current` is an
 * answer, its per-step `state` says where the sequence *stopped*, and it draws
 * no controls because there is nothing for an operator to do to it. Here
 * `current` is the operator's, it changes on a press, and the Back/Next
 * arithmetic, the panel and the wiring between the two are most of what this
 * component is. Four entries — `StatusSteps`, `Progress`, `Breadcrumb` and
 * `Pagination` — already carve this shape out in their `whenNotToUse`; it is
 * the thing they were all pointing at.
 *
 * **It is not `Tabs`, and that is why it is not a `tablist`.** Tabs are peers:
 * every panel exists, arrow keys rove between them, and the order carries no
 * meaning. A wizard is ordered and its steps are not peers, so borrowing the
 * role would promise a keyboard contract this deliberately does not have. It is
 * an `<ol>`, because it is one — which also gets a screen reader "3 of 4"
 * without anybody writing it into a label that then has to be kept in step.
 *
 * **It does not own the form, and it never blocks a move.** A step is `invalid`
 * because the caller says so, and whether pressing Next succeeds is the
 * caller's decision. A component that disabled Next on its own would be a dead
 * control with no explanation attached to it.
 *
 * ```tsx
 * <Stepper
 *   label={t("setup")}
 *   steps={steps}
 *   current={step}
 *   onCurrentChange={setStep}
 *   actions={<Button onClick={submit}>{t("publish")}</Button>}
 * >
 *   {panels[step]}
 * </Stepper>
 * ```
 */
export function Stepper({
  steps,
  current,
  onCurrentChange,
  treatment = "rail",
  reach = "visited",
  label,
  furthest,
  busy = false,
  actions,
  className,
  children,
  ...props
}: StepperProps) {
  const t = useTranslations("stepper");
  const locale = useLocale();
  const base = React.useId();
  /**
   * The shared-layout id, scoped to this instance.
   *
   * `Pagination` found the defect this avoids: its source declared the id at
   * module scope, so two pagers on one page share it and the indicator flies
   * across the screen between them. The catalogue puts ninety-six of these on
   * one page, which is where that stops being theoretical.
   */
  const indicator = React.useId();
  const panelId = `${base}-panel`;
  const labelId = (index: number) => `${base}-label-${index}`;
  const numberId = (index: number) => `${base}-number-${index}`;
  const descriptionId = (index: number) => `${base}-description-${index}`;

  const count = steps.length;
  const found = stepAt(steps, current);

  if (process.env.NODE_ENV !== "production" && count > 0 && found === -1) {
    // Reported, not thrown, unlike `StatusSteps`. That component's `current` is
    // the server's answer, so a mismatch is a rendering it must refuse; this
    // one's belongs to a caller whose own state can legitimately be mid-change.
    // It still says something, because falling back in silence is how a wizard
    // ends up showing step 1 while the caller believes it is on step 3.
    console.error(
      `<Stepper current="${current}"> does not match any step id: ${steps
        .map((step) => step.id)
        .join(", ")}`,
    );
  }

  const index = clampStep(found === -1 ? 0 : found, count);

  /**
   * The high-water mark, kept here unless the caller keeps it.
   *
   * React's "adjusting state when props change": a guarded `setState` in the
   * render body, not an effect. Two things this gets right that an effect does
   * not. It renders the *current* pass correctly, because `highWater` is
   * applied again where the value is read — an effect would draw the first
   * frame of every forward step one behind itself, with the tick arriving on
   * the next commit. And it is not what `react-hooks/set-state-in-effect` is
   * objecting to, which is the same objection in lint form.
   */
  const [seen, setSeen] = React.useState(index);
  if (seen < index) setSeen(index);
  const reached =
    furthest === undefined ? highWater(seen, index) : highWater(stepAt(steps, furthest), index);

  /**
   * Which way the operator last moved, so the panel arrives from that side
   *. Derived during render, the guarded form: an effect would draw the
   * new panel once in place before sliding it. `parity` flips per move, and
   * picks between two identical animations — changing the name is what
   * restarts one on a panel that stays mounted.
   */
  const [travel, setTravel] = React.useState<{
    index: number;
    direction: "forward" | "back" | null;
    parity: 0 | 1;
  }>({ index, direction: null, parity: 0 });
  if (travel.index !== index) {
    setTravel({
      index,
      direction: index > travel.index ? "forward" : "back",
      parity: travel.parity === 0 ? 1 : 0,
    });
  }

  const atStart = stepAdvance(index, -1, count) === index;
  const atEnd = stepAdvance(index, 1, count) === index;

  /**
   * Where focus goes when Back or Next is pressed: into the panel.
   *
   * That is the wizard pattern — the operator asked for the next step and the
   * next step is what they should be reading — and it also disposes of the
   * defect all four sources share. Pressing Continue on the second-to-last step
   * disables the very button holding focus, and the browser then drops focus to
   * the top of the document; there is nothing to rescue if focus was never on
   * the button when it went inert.
   *
   * A marker press is left alone on purpose: focus stays on the marker, which
   * is where the operator put it and where the next Tab should start.
   */
  const panelRef = React.useRef<HTMLDivElement>(null);
  const moveFocus = React.useRef(false);
  React.useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    panelRef.current?.focus();
  }, [index]);

  const go = (next: number, focusPanel: boolean) => {
    const wanted = clampStep(next, count);
    const target = steps[wanted];
    // `clampStep` answers `-1` for a wizard with no steps, which has nowhere to go.
    if (target === undefined || wanted === index) return;
    moveFocus.current = focusPanel;
    onCurrentChange(target.id);
  };

  const cells = steps.map((step, position) => {
    const state = stepState(position, index, reached, step.invalid === true);
    return {
      step,
      position,
      state,
      last: position === count - 1,
      // The current step stays pressable rather than being disabled into
      // unreachability: pressing it is a no-op, but a control a keyboard
      // cannot land on is a step the operator cannot find by tabbing.
      pressable:
        !busy && (position === index || isReachable(position, index, reached, reach, count)),
      /** The label, with its state in words — the glyph and the tone are for the eye only. */
      label: (
        <span id={labelId(position)} className={cn("text-theme-sm break-words", labelTone[state])}>
          {step.label}
          <span className="sr-only"> ({t(`state-${state}`)})</span>
        </span>
      ),
      description: step.description ? (
        <span
          id={descriptionId(position)}
          className="text-theme-xs text-foreground-subtle mt-0.5 block break-words"
        >
          {step.description}
        </span>
      ) : null,
    };
  });

  type Cell = (typeof cells)[number];

  const pressableProps = (cell: Cell) => ({
    type: "button" as const,
    disabled: !cell.pressable,
    "aria-current": cell.position === index ? ("step" as const) : undefined,
    "aria-controls": panelId,
    // The description describes; it does not name. Both treatments point at it
    // the same way, so a step announces alike whichever it is drawn in.
    "aria-describedby": cell.description ? descriptionId(cell.position) : undefined,
    onClick: () => go(cell.position, false),
  });

  /** A marker shows the step's number unless it shows a glyph instead. */
  const showsNumber = (cell: Cell) =>
    cell.state !== "invalid" && cell.state !== "done" && (cell.step.icon ?? null) === null;

  /**
   * The marker disc, and — in every treatment that has one — the button around
   * it.
   *
   * The `pointer-coarse:size-(--tap-target)` on the disc is not a copy of `Button`'s floor
   * and does not go with the coarse-pointer floor. It is a `<span>`, the button around it has no
   * size of its own, and unlike every other control here the **drawn** thing
   * grows: a marker is joined to its neighbours by a connector that meets it at
   * its own edge, so a target growing invisibly around a 36px disc would leave
   * the line ending in mid-air. What is 44px on a finger is the disc.
   */
  const marker = (cell: Cell) => {
    const disc = (
      <span
        className={cn(
          "rounded-control relative flex size-9 shrink-0 items-center justify-center border",
          "text-theme-sm font-semibold tabular-nums transition-colors",
          "pointer-coarse:size-(--tap-target)",
          markerTone[cell.state],
        )}
      >
        {cell.state === "invalid" ? (
          <TriangleAlert className="size-4" aria-hidden="true" />
        ) : cell.state === "done" ? (
          <Check className="size-4" strokeWidth={2.5} aria-hidden="true" />
        ) : showsNumber(cell) ? (
          <span id={numberId(cell.position)}>{formatNumber(cell.position + 1, { locale })}</span>
        ) : (
          cell.step.icon
        )}
        {cell.state === "current" && (
          <m.span
            layoutId={indicator}
            transition={{ type: "spring", bounce: 0.25, duration: 0.5 }}
            aria-hidden="true"
            className="ring-primary/40 rounded-panel pointer-events-none absolute -inset-1 ring-2"
          />
        )}
      </span>
    );

    if (reach === "none") return disc;

    return (
      <button
        {...pressableProps(cell)}
        // Named by the label beside it rather than by a second copy of the same
        // word: a marker whose only content is a tick would otherwise need an
        // `aria-label` that has to be kept in step with the text under it.
        //
        // And by its number first, where it shows one. WCAG 2.5.3: a
        // voice-control user says what they see, and what they see on the
        // marker is "2" — "click 2" reached nothing while the name was the
        // label alone.
        aria-labelledby={
          showsNumber(cell)
            ? `${numberId(cell.position)} ${labelId(cell.position)}`
            : labelId(cell.position)
        }
        className={cn(
          "focus-visible:outline-ring rounded-control focus-visible:outline-2 focus-visible:outline-offset-2",
          "disabled:cursor-not-allowed disabled:opacity-40",
        )}
      >
        {disc}
      </button>
    );
  };

  /**
   * The label as the control, for the one treatment with no marker to press.
   *
   * The button holds the label and nothing else, and the description sits
   * after it. It used to hold both and be named by the label alone,
   * which is what WCAG 2.5.3 refuses: the visible text of the control was more
   * than its name, so saying the whole of it reached nothing.
   */
  const labelControl = (cell: Cell) => {
    if (reach === "none")
      return (
        <span className="block min-w-0">
          {cell.label}
          {cell.description}
        </span>
      );
    return (
      <span className="block min-w-0">
        <button
          {...pressableProps(cell)}
          aria-labelledby={labelId(cell.position)}
          className={cn(
            "focus-visible:outline-ring rounded-control block w-full min-w-0 text-start",
            "focus-visible:outline-2 focus-visible:outline-offset-2",
            "disabled:cursor-not-allowed disabled:opacity-40",
          )}
        >
          {cell.label}
        </button>
        {cell.description}
      </span>
    );
  };

  return (
    // A container, so the rail can ask how wide *this* is. The viewport cannot:
    // the same stepper sits in a full page and in a 400px side sheet.
    <div className={cn("@container flex w-full min-w-0 flex-col gap-6", className)} {...props}>
      {treatment === "bar" && (
        /* The track is decoration: every fact it carries is in the list below
           it, in words. `aria-hidden` rather than a `progressbar` role, which
           would claim a fraction of one task — `Progress`'s own boundary. */
        <div className="flex gap-1" aria-hidden="true">
          {cells.map((cell) => (
            <span key={cell.step.id} className="bg-border relative h-2 flex-1 rounded-full">
              {cell.state === "done" && (
                <span className="bg-success/60 absolute inset-0 rounded-full" />
              )}
              {cell.state === "invalid" && (
                <span className="bg-danger absolute inset-0 rounded-full" />
              )}
              {cell.position === index && (
                <m.span
                  layoutId={indicator}
                  transition={{ type: "spring", bounce: 0.25, duration: 0.5 }}
                  className="bg-primary absolute inset-0 rounded-full"
                />
              )}
            </span>
          ))}
        </div>
      )}

      <ol
        aria-label={label}
        className={cn(
          // Turns vertical when the stepper's own box is under 560px: the same
          // list, laid out as a column. `stepper` is the container size
          // (`--container-stepper`), and the vertical treatment's classes are
          // repeated under it rather than switching the markup, which would
          // remount the markers and lose the travelling indicator.
          treatment === "rail" &&
            "@max-stepper:flex-col @max-stepper:flex-nowrap flex flex-wrap items-start",
          treatment === "vertical" && "flex flex-col",
          treatment === "bar" && "flex gap-2",
          treatment === "inline" && "flex flex-wrap items-center gap-x-3 gap-y-4",
        )}
      >
        {cells.map((cell) => (
          <li
            key={cell.step.id}
            className={cn(
              "min-w-0",
              treatment === "rail" &&
                "@max-stepper:flex @max-stepper:min-w-0 @max-stepper:flex-none @max-stepper:gap-3 @max-stepper:pb-6 @max-stepper:last:pb-0 min-w-16 flex-1 last:flex-initial",
              treatment === "vertical" && "flex gap-3 pb-6 last:pb-0",
              treatment === "bar" && "flex-1",
              treatment === "inline" && "flex min-w-28 flex-1 items-center gap-3 last:flex-initial",
            )}
          >
            {treatment === "rail" && (
              <>
                {/* `items-center` is what puts the connector on the marker's
                    centre line. The sources hardcoded that offset as a
                    percentage of the whole row — `12.5%` is 1/(2×4) and `16.67%`
                    is 1/(2×3) — so each of them worked for exactly the number
                    of steps its demo had. */}
                <div className="@max-stepper:flex-col @max-stepper:self-stretch flex items-center">
                  {marker(cell)}
                  {!cell.last && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "@max-stepper:mx-0 @max-stepper:mt-1 @max-stepper:h-auto @max-stepper:w-px mx-2 h-px flex-1",
                        connectorTone(cell.state),
                      )}
                    />
                  )}
                </div>
                <div className="@max-stepper:mt-0 @max-stepper:min-w-0 @max-stepper:pe-0 @max-stepper:pt-1.5 @max-stepper:pb-1 mt-2 pe-4">
                  {cell.label}
                  {cell.description}
                </div>
              </>
            )}

            {treatment === "vertical" && (
              <>
                {/* The connector is a flex child of a column that stretches to
                    the height of the text beside it, so it *reaches* the next
                    marker whatever the description does. A fixed height is the
                    obvious spelling and it is wrong: three lines of Persian in
                    one step and one word in the next leaves a rail made of
                    stubs, which is what this looked like before it was drawn at
                    a real viewport. */}
                <div className="flex flex-col items-center self-stretch">
                  {marker(cell)}
                  {!cell.last && (
                    <span
                      aria-hidden="true"
                      className={cn("mt-1 w-px flex-1", connectorTone(cell.state))}
                    />
                  )}
                </div>
                <div className="min-w-0 pt-1.5 pb-1">
                  {cell.label}
                  {cell.description}
                </div>
              </>
            )}

            {treatment === "inline" && (
              <>
                <div className="flex min-w-0 items-center gap-3">
                  {marker(cell)}
                  <div className="min-w-0">
                    {cell.label}
                    {cell.description}
                  </div>
                </div>
                {!cell.last && (
                  /* The chevron encodes a direction, so it flips. It stays
                     through a wrap, where it reads the way a wrapped trail's
                     separator does — the last one on a line points at the
                     first step of the next. */
                  <ChevronRight
                    aria-hidden="true"
                    className="text-foreground-subtle ms-auto size-4 shrink-0 rtl:rotate-180"
                  />
                )}
              </>
            )}

            {treatment === "bar" && labelControl(cell)}
          </li>
        ))}
      </ol>

      {/* `group` rather than `region`: the catalogue renders ninety-six of these
          on one page, and a landmark per cell is ninety-six landmarks. It is
          named by the step it is showing and focusable, so Back and Next can put
          the operator inside the thing they asked for. */}
      <div
        ref={panelRef}
        id={panelId}
        role="group"
        aria-labelledby={index >= 0 ? labelId(index) : undefined}
        aria-label={index >= 0 ? undefined : label}
        aria-busy={busy || undefined}
        tabIndex={-1}
        className={cn(
          "focus-visible:outline-ring min-w-0 focus-visible:outline-2 focus-visible:outline-offset-4",
          // None on the first render: arriving on a page is not travel.
          travel.direction === "forward" && "step-from-end",
          travel.direction === "back" && "step-from-start",
          travel.direction && (travel.parity === 0 ? "animate-step-in-a" : "animate-step-in-b"),
        )}
      >
        {children}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          disabled={atStart || busy}
          startIcon={<ChevronLeft className="size-4 rtl:rotate-180" aria-hidden="true" />}
          onClick={() => go(index - 1, true)}
        >
          {t("back")}
        </Button>

        {/* The readout *is* the live region. Two elements carrying the same
            words — one seen, one announced — is one more than either audience
            needs. */}
        <p aria-live="polite" className="text-theme-xs text-foreground-subtle tabular-nums">
          {t("step-of", { step: index + 1, steps: count })}
        </p>

        <div className="ms-auto flex flex-wrap items-center gap-3">
          {actions}
          <Button
            size="sm"
            disabled={atEnd || busy}
            endIcon={<ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true" />}
            onClick={() => go(index + 1, true)}
          >
            {t("next")}
          </Button>
        </div>
      </div>
    </div>
  );
}
