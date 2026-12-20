"use client";

import * as React from "react";

import {
  FIELD_BOX,
  FIELD_EDGE_INVALID,
  FIELD_EDGE_REST,
  FIELD_GROUP,
  FIELD_GROUP_EDGE_INVALID,
  READ_ONLY_SURFACE,
  useFormField,
} from "@/components/ui/form-field";
import { cn } from "@/lib/cn";

/**
 * What sits inside the field box beside the text. There are three kinds,
 * because each one owes a screen reader something different, and the kind is
 * the declaration rather than something guessed from the node:
 *
 * - `text` is a unit or a fixed prefix: a currency word, `MB`, `%`, `https://`.
 *   It is part of what the value means, so it joins the input's
 *   `aria-describedby`. A field that reads "12" and never says "12 of what" has
 *   said half of it.
 * - `icon` is a glyph: a magnifier, a card scheme's mark. It is decoration, so
 *   it is `aria-hidden`, and the name comes from `FormField`.
 * - `action` is a control of its own, such as a reveal or a clear button. It
 *   is rendered as it is and keeps its own name and its tab stop.
 */
export type InputAdornment =
  { text: string } | { icon: React.ReactNode } | { action: React.ReactNode };

export interface InputProps extends React.ComponentPropsWithoutRef<"input"> {
  /**
   * Visual state only. The *announced* state comes from `FormField` — a red
   * border with nothing behind it is decoration, which is what the audit found
   * on every field that showed a validation message.
   *
   * There is deliberately no affirmative twin. A `success` prop shipped
   * here for a while and was removed on measurement: **zero call sites**,
   * nothing in `FormField` announcing it, and no catalogue state to demonstrate
   * it under — `CatalogState` has none, and says why, because
   * `component-standards`' five states already use the word "success" for the
   * normal case. A green border nobody announces is paint only a sighted reader
   * gets, which is the same defect as the red one this comment is about, in the
   * other direction. If a fork needs *"this value has been checked and is
   * good"*, it belongs on `FormField` beside `required` and `readOnly`, with a
   * word — not on one control where every call site can forget it.
   */
  invalid?: boolean;
  /** Inside the box at the inline start. See `InputAdornment`. */
  start?: InputAdornment;
  /** Inside the box at the inline end. See `InputAdornment`. */
  end?: InputAdornment;
  /**
   * Which start the value sits at when the input has a `dir` of its own.
   *
   * - `own`, the default and the platform's answer: the start of the input's
   *   own direction. Right for a Latin identifier, which is typed left to right
   *   and grows from the left even in a Persian form.
   * - `page`: the start of the direction around the input. A number is
   *   `dir="ltr"` so its minus sign stays at its start, and in a Persian form it
   *   still belongs at the right with every other value, its unit at the far
   *   end. With `own` it sat at the left, beside the unit, with the reading start
   *   empty.
   *
   * It is a prop rather than a class a caller passes, because with an adornment
   * `className` lands on the group around the input and an `<input>` does not
   * inherit `text-align`. An input with no `dir` of its own is already in the
   * page's direction, so there `page` changes nothing.
   */
  valueStart?: "own" | "page";
}

/**
 * Extends the native input rather than re-declaring a subset of its props, so a
 * caller is never blocked from passing `autoComplete`, `inputMode`, `pattern`,
 * `readOnly` or a `data-*` attribute. Forwards its ref, which `FormField`,
 * react-hook-form and focus management all need.
 */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, invalid, type = "text", readOnly, start, end, valueStart = "own", ...props },
  ref,
) {
  // `textbox` is what an `<input>` presents, and declaring it is what lets the
  // hook return the read-only state at all. The state is then taken *out* of
  // the spread: this element has a `readonly` attribute of its own, and
  // `schema-forms` is clear that a fact should be stated once — the platform's
  // own attribute here, `aria-readonly` on the roles that have no attribute.
  const { "aria-readonly": inherited, ...field } = useFormField({ role: "textbox" });

  // The caller wins, so a plain `<Input readOnly />` outside a form still
  // behaves and still paints. Without the fallback a `FormField readOnly` would
  // draw the surface over a control that still accepted typing.
  const isReadOnly = readOnly ?? Boolean(inherited);
  const isInvalid = invalid || Boolean(field["aria-invalid"]);

  const inner = React.useRef<HTMLInputElement | null>(null);
  const setRef = React.useCallback(
    (node: HTMLInputElement | null) => {
      inner.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  // The input's `end` is the page's start exactly when the two directions
  // differ, so the rule stays logical and names no side. The variants are in
  // `globals.css`, with the reasons the shorter spellings were refused.
  const pageStart =
    valueStart === "page" &&
    (props.dir === "ltr" ? "within-rtl:text-end" : props.dir === "rtl" && "within-ltr:text-end");

  const startId = React.useId();
  const endId = React.useId();

  if (!start && !end) {
    return (
      <input
        ref={setRef}
        type={type}
        {...field}
        {...props}
        readOnly={isReadOnly || undefined}
        className={cn(
          FIELD_BOX,
          // Its own: a fixed control height, the platform's own decorations off,
          // and a placeholder attribute the trigger-shaped members of this family
          // do not have.
          "text-foreground placeholder:text-foreground-subtle h-11 appearance-none",
          isInvalid ? FIELD_EDGE_INVALID : FIELD_EDGE_REST,
          isReadOnly && READ_ONLY_SURFACE,
          pageStart,
          className,
        )}
      />
    );
  }

  // A unit is described, and it comes first. The description is heard after
  // the name and the value, so "12, Toman" is the order a reader wants, with
  // the field's own hint and error after it.
  const describedBy =
    [
      start && "text" in start ? startId : undefined,
      end && "text" in end ? endId : undefined,
      field["aria-describedby"],
      props["aria-describedby"],
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    // The box is drawn around the input, not on it, and that is `a11y-rtl`'s
    // rule. A `tel`, `url` or masked value carries its own direction, and a
    // padding or a corner written on it resolves against that direction and not
    // the page's. The input and its adornments are plain flex siblings here, so
    // nothing has to agree with anything.
    //
    // `dir` keeps its native meaning and stays on the input, and the group
    // takes the direction around it. That is right for a unit: `NumberInput` is
    // `dir="ltr"` for its minus sign, and "Toman" still belongs after the number
    // in a Persian line. A prefix that is part of a left-to-right value, such as
    // `https://`, wants the whole group in that direction, so the caller puts
    // the group in an element with `dir="ltr"`. `MaskedInput` does exactly that.
    <div
      className={cn(
        FIELD_GROUP,
        "h-11 cursor-text",
        isInvalid ? FIELD_GROUP_EDGE_INVALID : FIELD_EDGE_REST,
        isReadOnly && READ_ONLY_SURFACE,
        className,
      )}
      onPointerDown={(event) => {
        // Pressing the padding or a unit puts the caret in the field, as
        // pressing a plain input's padding does. A press on an action is the
        // action's.
        const target = event.target as HTMLElement;
        if (target === inner.current || target.closest("[data-input-action]")) return;
        if (props.disabled) return;
        event.preventDefault();
        inner.current?.focus();
      }}
    >
      {start && <Adornment id={startId} adornment={start} edge="start" />}
      <input
        ref={setRef}
        type={type}
        {...field}
        {...props}
        aria-describedby={describedBy}
        readOnly={isReadOnly || undefined}
        className={cn(
          "text-foreground placeholder:text-foreground-subtle h-full min-w-0 flex-1 appearance-none bg-transparent outline-hidden disabled:cursor-not-allowed disabled:opacity-50",
          pageStart,
        )}
      />
      {end && <Adornment id={endId} adornment={end} edge="end" />}
    </div>
  );
});

function Adornment({
  id,
  adornment,
  edge,
}: {
  id: string;
  adornment: InputAdornment;
  edge: "start" | "end";
}) {
  if ("text" in adornment) {
    return (
      <span id={id} className="text-foreground-muted shrink-0 whitespace-nowrap">
        {adornment.text}
      </span>
    );
  }
  if ("icon" in adornment) {
    return (
      <span aria-hidden className="text-foreground-subtle flex shrink-0 [&_svg]:size-4">
        {adornment.icon}
      </span>
    );
  }
  // A control keeps its own name and its own size. It sits closer to the edge
  // than text does, because a 36px button in 16px of padding looks adrift.
  return (
    <span
      data-input-action=""
      className={cn("flex shrink-0", edge === "start" ? "-ms-2.5" : "-me-2.5")}
    >
      {adornment.action}
    </span>
  );
}
