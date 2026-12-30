"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { registerField, type FieldControlProps } from "@/lib/forms/registry";

import { inBraces, inserted } from "./messages";

interface MessageConfig {
  maxLength?: number;
  placeholders?: readonly string[];
  /** Already in the reader's words. */
  said?: { title: string; none: string; help: string };
  insert?: (name: string) => string;
  missing?: (name: string) => string;
}

/** The sentence, and under it the placeholders it has to keep, each one press away. */
function MessageField({ field, value, onChange, onBlur, disabled }: FieldControlProps<string>) {
  const box = React.useRef<HTMLTextAreaElement>(null);
  const {
    maxLength,
    placeholders = [],
    said,
    insert,
    missing,
  } = (field.config ?? {}) as MessageConfig;
  const text = value ?? "";
  const put = (name: string) => {
    const from = box.current?.selectionStart ?? text.length;
    const to = box.current?.selectionEnd ?? from;
    onChange(inserted(text, name, from, to));
    box.current?.focus();
  };
  const absent = placeholders.filter((name) => !text.includes(inBraces(name)));
  return (
    <>
      <Textarea
        ref={box}
        dir="auto"
        autoGrow
        showCount
        maxLength={maxLength}
        value={text}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        disabled={disabled}
        readOnly={field.readOnly}
      />
      {said && !field.readOnly && (
        <div className="mt-3 flex flex-col gap-2">
          <p className="text-theme-sm text-foreground font-medium">{said.title}</p>
          {placeholders.length === 0 ? (
            <p className="text-theme-sm text-foreground-muted">{said.none}</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {placeholders.map((name) => (
                  <Button
                    key={name}
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label={insert?.(inBraces(name))}
                    disabled={disabled}
                    onClick={() => put(name)}
                  >
                    <bdi className="font-mono">{inBraces(name)}</bdi>
                  </Button>
                ))}
              </div>
              <p role="status" className="text-theme-sm text-warning-strong empty:hidden">
                {absent.map((name) => missing?.(inBraces(name))).join(" · ")}
              </p>
              <p className="text-theme-sm text-foreground-muted">{said.help}</p>
            </>
          )}
        </div>
      )}
    </>
  );
}

export const registerMessageField = () =>
  registerField<string>(
    "SYSTEM_MESSAGE",
    {
      control: MessageField,
      empty: () => "",
      parse: (raw) => (typeof raw === "string" ? raw : ""),
    },
    { replace: true },
  );
