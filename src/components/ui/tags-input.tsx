"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { CHIP, ChipRemove } from "@/components/ui/chip-parts";
import {
  FIELD_EDGE_REST,
  FIELD_GROUP_EDGE_INVALID,
  FIELD_GROUP_FOCUS,
  READ_ONLY_SURFACE,
  useFormField,
} from "@/components/ui/form-field";
import { cn } from "@/lib/cn";

import { COMMIT_KEYS, addTags, hasSeparator, splitTags } from "./tags-input-value";

export interface TagsInputProps {
  /** The tags, as typed. Controlled. */
  value: string[];
  onValueChange: (next: string[]) => void;
  /** At most this many. Drawn as a count under the field, and described rather than live. */
  max?: number;
  placeholder?: string;
  disabled?: boolean;
  /** Shown, not collected. Read from the surrounding `FormField` when it is not passed. */
  readOnly?: boolean;
  invalid?: boolean;
  /** The name, when there is no `FormField` label to take it from. */
  "aria-label"?: string;
  /**
   * A `+ Add` button at the end of the box, which takes what is typed. Enter
   * and a comma still do; the button is what a phone keyboard and a person
   * who has never met a chip input can see. A list of addresses asks for it.
   */
  addButton?: boolean;
  className?: string;
}

/**
 * Words somebody types, kept as a list.
 *
 * Nothing in the base edited a free `string[]`: `Combobox` multiple chooses
 * out of a list somebody else wrote, and a keyword list is typed. So this is
 * the other half of that field — the same chips, from `chip-parts`, around a
 * text input rather than a listbox.
 *
 * - **Enter, a comma or a Persian comma commits** what has been typed, and so
 *   does leaving the field: a word typed and not yet committed when the form
 *   is saved is a word the operator believes they gave.
 * - **A pasted list is split** on commas, semicolons (both scripts), newlines
 *   and tabs — a column copied out of a spreadsheet arrives as tags.
 * - **Duplicates are compared, not kept**, through `normaliseForSearch`, so
 *   `۱۴۰۵` and `1405` are one tag. The tag keeps its first spelling.
 * - **Backspace in an empty box removes the last tag**; every tag also has its
 *   own named remove button, which is the route that does not need a keyboard.
 *
 * Each change is announced once, politely — added, removed, already there,
 * or full. The count against `max` is described on the input rather than live,
 * so a screen reader hears it when it arrives at the field and not after every
 * key.
 *
 * Each chip is `dir="auto"`: a tag is a word in its own script, and an English
 * one in a Persian list reorders against its neighbours if it inherits the
 * list's direction.
 */
export const TagsInput = React.forwardRef<HTMLInputElement, TagsInputProps>(function TagsInput(
  {
    value,
    onValueChange,
    max,
    placeholder,
    disabled,
    readOnly,
    invalid,
    "aria-label": ariaLabel,
    addButton = false,
    className,
  },
  forwarded,
) {
  const t = useTranslations("tags-input");
  const { "aria-readonly": inherited, ...field } = useFormField({ role: "textbox" });
  const isReadOnly = readOnly ?? Boolean(inherited);
  const isDisabled = disabled ?? Boolean(field.disabled);
  const isInvalid = invalid ?? Boolean(field["aria-invalid"]);

  const [draft, setDraft] = React.useState("");
  const [announcement, setAnnouncement] = React.useState("");
  const inner = React.useRef<HTMLInputElement | null>(null);
  const setRef = (node: HTMLInputElement | null) => {
    inner.current = node;
    if (typeof forwarded === "function") forwarded(node);
    else if (forwarded) forwarded.current = node;
  };
  const baseId = React.useId();
  const countId = `${baseId}-count`;
  const hintId = `${baseId}-hint`;

  const commit = (offered: string[]) => {
    if (offered.length === 0) return;
    const result = addTags(value, offered, max);
    if (result.added.length > 0) onValueChange(result.next);
    // One sentence per change, and the one that matters most wins: a tag the
    // cap refused is the thing the operator did not get.
    if (result.refused.length > 0) setAnnouncement(t("full", { max: max ?? 0 }));
    else if (result.added.length > 0)
      setAnnouncement(t("added", { tags: result.added.join(t("list-separator")) }));
    else if (result.duplicates.length > 0)
      setAnnouncement(t("duplicate", { tag: result.duplicates[0] ?? "" }));
  };

  const commitDraft = () => {
    const parts = splitTags(draft);
    setDraft("");
    commit(parts);
  };

  const remove = (index: number) => {
    const tag = value[index];
    if (tag === undefined) return;
    onValueChange(value.filter((_, at) => at !== index));
    setAnnouncement(t("removed", { tag }));
    inner.current?.focus();
  };

  const describedBy =
    [
      field["aria-describedby"],
      isReadOnly ? undefined : hintId,
      max !== undefined ? countId : undefined,
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <div
        className={cn(
          // Combobox's box, for the same reason: it grows. A minimum rather
          // than a height, and the chips wrap onto a second row.
          "rounded-control flex min-h-11 w-full flex-wrap items-center gap-1.5 border bg-transparent px-3 py-1.5",
          "shadow-theme-xs text-sm transition",
          FIELD_GROUP_FOCUS,
          isInvalid ? FIELD_GROUP_EDGE_INVALID : FIELD_EDGE_REST,
          isDisabled && "bg-surface-sunken cursor-not-allowed",
          isReadOnly && READ_ONLY_SURFACE,
          !isDisabled && !isReadOnly && "cursor-text",
        )}
        onPointerDown={(event) => {
          // The padding puts the caret in the field; a chip's button is its own.
          if (isDisabled || (event.target as HTMLElement).closest("button")) return;
          if (event.target === event.currentTarget) {
            event.preventDefault();
            inner.current?.focus();
          }
        }}
      >
        {value.map((tag, index) => (
          <span key={`${index}:${tag}`} className={CHIP}>
            <span dir="auto">{tag}</span>
            {!isReadOnly && (
              <ChipRemove
                disabled={isDisabled}
                label={t("remove", { tag })}
                onClick={() => remove(index)}
              />
            )}
          </span>
        ))}
        <input
          ref={setRef}
          type="text"
          {...field}
          aria-label={ariaLabel}
          aria-describedby={describedBy}
          aria-invalid={isInvalid || undefined}
          disabled={isDisabled}
          readOnly={isReadOnly || undefined}
          autoComplete="off"
          enterKeyHint="done"
          // No `dir="auto"` here, unlike the chips: an empty input resolves
          // `auto` to left-to-right, so a Persian placeholder was drawn
          // backwards in a Persian panel. A word being typed takes the
          // field's direction; the chip it becomes takes its own.
          placeholder={value.length === 0 ? placeholder : undefined}
          value={draft}
          onChange={(event) => {
            const text = event.target.value;
            // A separator that arrived without a keydown — a phone keyboard
            // reports `Unidentified`, and an input method composes — still
            // commits everything before it.
            if (hasSeparator(text)) {
              const parts = text.split(/[,،;؛\n\t]/);
              const rest = parts.pop() ?? "";
              commit(parts.map((part) => part.trim()).filter(Boolean));
              setDraft(rest);
            } else {
              setDraft(text);
            }
          }}
          onPaste={(event) => {
            const text = event.clipboardData.getData("text");
            // A single-line input turns a pasted newline into a space before
            // `onChange` sees it, so a pasted column has to be read here.
            if (!hasSeparator(text)) return;
            event.preventDefault();
            commit(splitTags(draft + text));
            setDraft("");
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (COMMIT_KEYS.has(event.key)) {
              // Enter with nothing typed is the form's, not this field's.
              if (draft.trim() === "" && event.key === "Enter") return;
              event.preventDefault();
              commitDraft();
            } else if (event.key === "Backspace" && draft === "" && value.length > 0) {
              event.preventDefault();
              remove(value.length - 1);
            }
          }}
          onBlur={commitDraft}
          className="text-foreground placeholder:text-foreground-subtle min-w-20 flex-1 bg-transparent py-1 outline-hidden disabled:cursor-not-allowed"
        />
        {addButton && !isReadOnly && (
          <button
            type="button"
            disabled={isDisabled}
            // Keeps the caret where it is: the press takes the typed word, and
            // the field is still where the next one goes.
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => {
              if (draft.trim() === "") {
                inner.current?.focus();
                return;
              }
              commitDraft();
              inner.current?.focus();
            }}
            className="text-primary-strong hover:bg-primary-subtle focus-visible:outline-ring rounded-item text-theme-xs inline-flex min-h-(--target-min) shrink-0 items-center gap-1 px-2 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:min-h-(--tap-target)"
          >
            <Plus aria-hidden="true" className="size-3.5" />
            {t("add")}
          </button>
        )}
      </div>

      {!isReadOnly && (
        <span id={hintId} className="sr-only">
          {t("hint")}
        </span>
      )}
      {max !== undefined && (
        <span
          id={countId}
          className={cn(
            "text-theme-xs self-end tabular-nums",
            value.length >= max ? "text-foreground" : "text-foreground-subtle",
          )}
        >
          {t("count", { count: value.length, max })}
        </span>
      )}
      <span aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </div>
  );
});
