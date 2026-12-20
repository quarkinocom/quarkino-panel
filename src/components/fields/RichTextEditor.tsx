"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { cn } from "@/lib/cn";
import { sanitizeHtml } from "@/lib/html/sanitize";

/**
 * The editor half of RICHTEXT, kept in its own module so it can be imported on
 * demand.
 *
 * Deliberately small, and that is a decision rather than a limitation. The
 * weight in RICHTEXT belongs on the **sanitiser**, because
 * `security-review` names this the single most likely stored-XSS vector in
 * Quarkino and that is about rendering — a hostile value can arrive from a
 * database seeded years ago or from an API client, and the editor was never
 * the boundary.
 *
 * So the base ships a `contenteditable` with a short command set and no
 * dependency, and a fork that wants ProseMirror registers its own `RICHTEXT`
 * entry with `{ replace: true }` — changing no base file, which is what the
 * registry exists for. Carrying ~120 KB of editor that one of the two products
 * has no use for is not a cost a *base* should impose.
 */
export interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  onBlur: () => void;
  disabled?: boolean;
  label: string;
}

/** The commands the toolbar offers. `execCommand` is deprecated and universally implemented. */
const COMMANDS = [
  { command: "bold", key: "bold" },
  { command: "italic", key: "italic" },
  { command: "insertUnorderedList", key: "bullets" },
  { command: "insertOrderedList", key: "numbers" },
] as const;

export default function RichTextEditor({
  value,
  onChange,
  onBlur,
  disabled,
  label,
}: RichTextEditorProps) {
  const t = useTranslations("forms.richtext");
  const body = React.useRef<HTMLDivElement>(null);

  /**
   * Written into the DOM only when it differs from what is there.
   *
   * A `contenteditable` is uncontrolled by nature: setting `innerHTML` on
   * every render puts the caret back at the start, so the operator types one
   * character and the cursor jumps home. Comparing first is what keeps typing
   * possible at all.
   */
  React.useEffect(() => {
    const element = body.current;
    if (!element) return;
    const safe = sanitizeHtml(value ?? "");
    if (element.innerHTML !== safe) element.innerHTML = safe;
  }, [value]);

  const publish = () => {
    // Sanitised on the way out as well as on the way in. A paste carries
    // whatever the source document had, and the editor is not where that
    // should be decided.
    if (body.current) onChange(sanitizeHtml(body.current.innerHTML));
  };

  return (
    <div className="border-border-strong rounded-control flex flex-col border">
      <div
        role="toolbar"
        aria-label={t("toolbar")}
        className="border-border flex gap-1 border-b p-1"
      >
        {COMMANDS.map(({ command, key }) => (
          <button
            key={command}
            type="button"
            disabled={disabled}
            // The mouse must not take focus out of the editable region, or the
            // command applies to no selection.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              document.execCommand(command);
              publish();
            }}
            className="text-theme-xs text-foreground-muted hover:bg-surface-raised hover:text-foreground focus-visible:outline-ring rounded-control tap-area min-h-(--target-min) min-w-(--target-min) px-2 py-1 font-medium focus-visible:outline-2 disabled:opacity-50"
          >
            {t(key)}
          </button>
        ))}
      </div>
      <div
        ref={body}
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        contentEditable={!disabled}
        suppressContentEditableWarning
        onInput={publish}
        onBlur={() => {
          publish();
          onBlur();
        }}
        onPaste={(event) => {
          // Plain text, always. Pasting from a word processor otherwise brings
          // its stylesheet, its fonts and occasionally its scripts — and the
          // sanitiser would strip most of it anyway, leaving markup nobody
          // asked for and a diff nobody can read.
          event.preventDefault();
          const text = event.clipboardData.getData("text/plain");
          document.execCommand("insertText", false, text);
          publish();
        }}
        className={cn(
          "text-theme-sm text-foreground min-h-32 p-3 focus-visible:outline-none",
          "[&_ol]:list-decimal [&_ol]:ps-6 [&_ul]:list-disc [&_ul]:ps-6",
          disabled && "opacity-50",
        )}
      />
    </div>
  );
}
