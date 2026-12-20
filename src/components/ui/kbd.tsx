import * as React from "react";

import { cn } from "@/lib/cn";

export interface KbdProps extends Omit<React.ComponentPropsWithoutRef<"span">, "children"> {
  /**
   * The chord, written the way it is pressed: `Ctrl+B`, `⌘K`, `Esc`, `↑ ↓`.
   * Split on `+` into one key each.
   */
  children: string;
  /** Smaller, for a chord sitting inside a line of text rather than beside one. */
  size?: "sm" | "md";
}

/**
 * A key, or a chord of them.
 *
 * **The legend on a physical key is not language.** `Ctrl`, `Esc` and `⌘` are
 * printed on the hardware in front of the operator and do not change when the
 * panel does, which is why `check-hardcoded-strings` exempts them by name and
 * why nothing here goes through `messages/*.json`. The *label* beside a
 * shortcut is language; the shortcut is not.
 *
 * **Direction is the whole reason this is a component.** `Ctrl`, `+` and `B`
 * are bidi-neutral or weak, so in a Persian sentence the algorithm reorders
 * them against the words around them — the palette's `↑ ↓` ended up at the far
 * end of the line, beside the wrong verb. Isolating the chord fixes it, and
 * writing the arrows into a translated string does not. That fact was recorded
 * in a comment inside `command-palette.tsx` and nowhere else, which made it one
 * component's private knowledge rather than the base's.
 */
export function Kbd({ children, size = "md", className, ...props }: KbdProps) {
  // A chord, not a sentence: `Ctrl+Shift+S` is three keys and one plus between
  // each. A lone `+` as the key itself survives, because splitting a
  // single-character string leaves it whole.
  const keys = children.length === 1 ? [children] : children.split("+").filter(Boolean);

  return (
    <span
      dir="ltr"
      {...props}
      className={cn("inline-flex items-center gap-0.5 font-mono whitespace-nowrap", className)}
    >
      {keys.map((key, index) => (
        <React.Fragment key={index}>
          {index > 0 && (
            <span aria-hidden className="text-foreground-subtle">
              +
            </span>
          )}
          <kbd
            className={cn(
              "border-border-strong bg-surface-raised text-foreground-muted rounded-mark border",
              size === "sm" ? "text-theme-xs px-1" : "text-theme-xs px-1.5 py-0.5",
            )}
          >
            {key.trim()}
          </kbd>
        </React.Fragment>
      ))}
    </span>
  );
}
