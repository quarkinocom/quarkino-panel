"use client";

import dynamic from "next/dynamic";

import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { FieldControlProps } from "@/lib/forms/registry";

import { useInsertAtCaret } from "./caret";
import { asText, insertionsOf, textConfigOf } from "./options";

/** Loaded only where a field offers insertions: this control is on every form. */
const InsertMenu = dynamic(() => import("./InsertMenu"), {
  ssr: false,
  loading: () => <Skeleton className="rounded-control h-8 w-36" />,
});

/**
 * A single line of text.
 *
 * `autocomplete` comes from the metadata rather than being guessed. A password
 * manager offers to fill a field it recognises, and one that guesses wrong
 * offers to fill a slug with somebody's street address — so the default is
 * `off` and a server that knows says so.
 *
 * `config.insert` offers pieces of text from a menu beside it, put in at the
 * caret — the same convention `TextareaField` reads.
 */
export function TextField({ field, value, onChange, onBlur, disabled }: FieldControlProps<string>) {
  const current = asText(value);
  const insertions = insertionsOf(field);
  const [caretRef, insert, restore] = useInsertAtCaret<HTMLInputElement>(current, onChange);
  // `off` by default: a password manager that guesses wrong offers to fill a
  // slug with somebody's street address. A server that knows says so.
  const input = (
    <Input
      ref={caretRef}
      type="text"
      value={current}
      disabled={disabled}
      readOnly={field.readOnly}
      onChange={(event) => onChange(event.target.value)}
      // Words in either script read in their own direction, so an English
      // sentence in a Persian form keeps its full stop at its end; an empty
      // box keeps the page's side, where its placeholder is.
      dir={current ? "auto" : undefined}
      onBlur={onBlur}
      {...textConfigOf(field, "off")}
    />
  );
  if (insertions.length === 0 || field.readOnly) return input;
  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">{input}</div>
      <InsertMenu
        items={insertions}
        label={typeof field.config?.insertLabel === "string" ? field.config.insertLabel : undefined}
        disabled={disabled}
        onInsert={insert}
        onClose={restore}
      />
    </div>
  );
}
