"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import {
  FIELD_BOX,
  FIELD_EDGE_INVALID,
  FIELD_EDGE_REST,
  READ_ONLY_SURFACE,
  useFormField,
} from "@/components/ui/form-field";
import { cn } from "@/lib/cn";

export interface TextareaProps extends React.ComponentPropsWithoutRef<"textarea"> {
  invalid?: boolean;
  /**
   * Grow with the text, from `rows` to `maxRows`, and scroll after that
   *. A description field that stays four rows while somebody writes
   * twenty hides most of what they wrote; one that grows without a ceiling
   * pushes the form's own actions off the screen.
   */
  autoGrow?: boolean;
  /** The ceiling for `autoGrow`, in rows. */
  maxRows?: number;
  /**
   * Count the characters against `maxLength`, `۲۴ / ۱۲۰`, so the limit is
   * found before it is hit. Needs `maxLength`: a count against nothing is a
   * number with no question behind it.
   */
  showCount?: boolean;
}

/** The share of the limit left at which the count starts being said aloud. */
const NEAR = 0.1;

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  {
    className,
    invalid,
    rows = 4,
    readOnly,
    autoGrow,
    maxRows = 10,
    showCount,
    maxLength,
    style,
    onInput,
    ...props
  },
  ref,
) {
  const t = useTranslations("textarea");
  // The same trade as `input.tsx`: declare the role so the hook will answer,
  // then drop the ARIA state because this element carries the real attribute.
  const { "aria-readonly": inherited, ...field } = useFormField({ role: "textbox" });
  const isReadOnly = readOnly ?? Boolean(inherited);
  const countId = React.useId();
  const inner = React.useRef<HTMLTextAreaElement | null>(null);
  const setRef = (node: HTMLTextAreaElement | null) => {
    inner.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  };

  // The length is the element's, so an uncontrolled box counts too. It is
  // read from the value when there is one, and from the element as it is
  // typed into otherwise.
  const [typed, setTyped] = React.useState(
    () => String(props.value ?? props.defaultValue ?? "").length,
  );
  const length = props.value === undefined ? typed : String(props.value).length;
  const counting = Boolean(showCount && maxLength);

  // The height follows `scrollHeight` after each change, and `field-grow`
  // clamps it between the rows and the ceiling. In a layout effect, so the
  // in-between height is never painted and the page does not jump.
  const grow = React.useCallback(() => {
    const node = inner.current;
    if (!node || !autoGrow) return;
    node.style.height = "auto";
    const border = node.offsetHeight - node.clientHeight;
    node.style.height = `${node.scrollHeight + border}px`;
  }, [autoGrow]);
  React.useLayoutEffect(grow, [grow, props.value]);

  const describedBy =
    [field["aria-describedby"], props["aria-describedby"], counting ? countId : undefined]
      .filter(Boolean)
      .join(" ") || undefined;

  const box = (
    <textarea
      ref={setRef}
      rows={rows}
      {...field}
      {...props}
      maxLength={maxLength}
      aria-describedby={describedBy}
      readOnly={isReadOnly || undefined}
      onInput={(event) => {
        onInput?.(event);
        setTyped(event.currentTarget.value.length);
        grow();
      }}
      style={
        autoGrow
          ? ({
              ...style,
              "--field-rows": rows,
              "--field-max-rows": Math.max(rows, maxRows),
            } as React.CSSProperties)
          : style
      }
      className={cn(
        FIELD_BOX,
        // No height: this one grows with `rows`, which is the whole difference
        // between it and `Input`.
        "text-foreground placeholder:text-foreground-subtle",
        autoGrow && "field-grow",
        invalid || field["aria-invalid"] ? FIELD_EDGE_INVALID : FIELD_EDGE_REST,
        isReadOnly && READ_ONLY_SURFACE,
        className,
      )}
    />
  );

  if (!counting || !maxLength) return box;

  const left = maxLength - length;
  const near = left <= Math.ceil(maxLength * NEAR);
  return (
    <div>
      {box}
      {/* The count is part of the field's description, so it is read with the
          field on focus. What is said *as it changes* is only the remainder,
          and only near the limit: a live count on every keystroke talks over
          the typing it is counting. */}
      <p
        id={countId}
        className={cn(
          "text-theme-xs mt-1.5 text-end tabular-nums",
          left < 0 ? "text-danger-strong" : near ? "text-warning-strong" : "text-foreground-subtle",
        )}
      >
        {t("count", { count: length, max: maxLength })}
      </p>
      <span aria-live="polite" className="sr-only">
        {near ? t("remaining", { count: Math.max(0, left) }) : ""}
      </span>
    </div>
  );
});
