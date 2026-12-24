"use client";

import dynamic from "next/dynamic";
import * as React from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import type { FieldControlProps } from "@/lib/forms/registry";

import { useInsertAtCaret } from "./caret";
import { asText, insertionsOf, measureOf, textConfigOf } from "./options";

/**
 * Both loaded only where a field asks for them: this control is on nearly
 * every form, and the menu and the count are on very few.
 */
const InsertMenu = dynamic(() => import("./InsertMenu"), {
  ssr: false,
  loading: () => <Skeleton className="rounded-control h-8 w-36" />,
});
const TextMeasure = dynamic(() => import("./TextMeasure"), {
  ssr: false,
  loading: () => <Skeleton className="mt-1.5 h-4 w-40" />,
});

/**
 * A paragraph from the server's metadata.
 *
 * **It grows by default**, up to `config.maxRows` or ten rows, because
 * this type is chosen when more than a line is expected and a fixed box hides
 * what was written. `config.autoGrow: false` keeps it fixed. **It counts
 * whenever the server states a `maxLength`**: a limit the operator can only
 * find by being cut off is a limit the form has kept to itself.
 *
 * Two more things it reads from `config`, both for text that is sent rather
 * than shown:
 *
 * - `insert` (with `insertLabel`): pieces of text offered from a menu and put
 *   in at the caret, so a placeholder is chosen rather than typed from memory.
 * - `measure`: `"length"` counts characters for a destination with no stated
 *   limit; `"sms"` counts the text messages it is sent as, GSM-7 or UCS-2,
 *   by the part sizes in `smsParts` (`{ gsm7: { single, each }, ucs2: … }`),
 *   and in characters only without them. `cutAt` says where the destination
 *   stops reading.
 */
export function TextareaField({
  field,
  value,
  onChange,
  onBlur,
  disabled,
}: FieldControlProps<string>) {
  const config = field.config ?? {};
  const text = textConfigOf(field, "off");
  const current = asText(value);
  const insertions = insertionsOf(field);
  const measure = measureOf(field);
  const measureId = React.useId();
  const [caretRef, insert, restore] = useInsertAtCaret<HTMLTextAreaElement>(current, onChange);
  const offerInsert = insertions.length > 0 && !field.readOnly;

  const box = (
    <Textarea
      ref={caretRef}
      value={current}
      disabled={disabled}
      readOnly={field.readOnly}
      // Its own: how tall to start. Four lines rather than the platform's two,
      // because this type is chosen when a sentence is expected.
      rows={typeof config.rows === "number" ? config.rows : 4}
      // Words in either script read in their own direction, so an English
      // sentence in a Persian form keeps its full stop at its end; an empty
      // box keeps the page's side, where its placeholder is.
      dir={current ? "auto" : undefined}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
      autoGrow={config.autoGrow !== false}
      maxRows={typeof config.maxRows === "number" ? config.maxRows : undefined}
      showCount={text.maxLength !== undefined}
      {...(measure ? { "aria-describedby": measureId } : {})}
      {...text}
    />
  );
  if (!offerInsert && !measure) return box;

  return (
    <div className="flex flex-col gap-2">
      {offerInsert && (
        <div className="flex flex-wrap justify-end gap-2">
          <InsertMenu
            items={insertions}
            label={typeof config.insertLabel === "string" ? config.insertLabel : undefined}
            disabled={disabled}
            onInsert={insert}
            onClose={restore}
          />
        </div>
      )}
      <div>
        {box}
        {measure && (
          <TextMeasure
            id={measureId}
            text={current}
            kind={measure}
            cutAt={typeof config.cutAt === "number" ? config.cutAt : undefined}
            // Read where it is used, so the alphabet tables load only with the count.
            parts={config.smsParts}
          />
        )}
      </div>
    </div>
  );
}
