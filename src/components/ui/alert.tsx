"use client";

import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading-level";
import { cn } from "@/lib/cn";
import type { StatusTone } from "@/components/ui/status-chip";

/**
 * Four of `StatusChip`'s six, and the two that are missing say why.
 *
 * `neutral` and `progress` are states a *record* can be in; an alert is a
 * condition the panel is reporting, and "this is neutral" is not one. What
 * changed here is `error` → `danger`: `error` is the name of a colour ramp in
 * `globals.css`, and a component that names a ramp is a component a fork
 * cannot re-brand.
 */
export type AlertTone = Extract<StatusTone, "success" | "warning" | "danger" | "info">;

const TONE_CLASSES: Record<AlertTone, { container: string; icon: string }> = {
  success: { container: "border-success/30 bg-success-subtle", icon: "text-success-strong" },
  warning: { container: "border-warning/30 bg-warning-subtle", icon: "text-warning-strong" },
  danger: { container: "border-danger/30 bg-danger-subtle", icon: "text-danger-strong" },
  info: { container: "border-info/30 bg-info-subtle", icon: "text-info-strong" },
};

export interface AlertProps extends Omit<React.ComponentPropsWithoutRef<"div">, "title"> {
  /** Which condition this is. Carried by a shape as well as a colour. */
  variant: AlertTone;
  /** One line. Already translated — the base supplies none. */
  title: string;
  /**
   * The detail. Already translated.
   *
   * A sentence is a `<p>`. Anything else — a list of what is wrong, a command
   * in a code block — is drawn in a `<div>`, because a list inside a
   * paragraph is a block in a phrasing parent, which each parser repairs its
   * own way.
   */
  message: React.ReactNode;
  /**
   * The link's own words, and required when there is a link.
   *
   * It defaulted to the string "Learn more", which is the one thing a
   * component in this base may never hold: every word a person reads comes
   * from `messages/*.json`, and a default in English is a default that ships
   * to a Persian panel.
   */
  link?: { href: string; text: string };
  /**
   * A remedy the operator can take here, without leaving the page.
   *
   * The non-navigating twin of `link`. A condition that stays true usually has
   * something to do about it — rotate the key, retry the sync, reconnect — and
   * until now the only affordance this component had was an anchor, so a
   * remedy that is not a page had nowhere to go.
   *
   * **One, and not a list.** Two competing buttons in a banner that persists
   * is an Accept/Reject pair, which is a decision about a record and belongs on
   * the record. If a condition genuinely has two remedies, the second is a
   * link to where they are both explained.
   *
   * `label` is required for the reason `link.text` is: it defaulted to the
   * English string "Learn more" here once, and a default in English is a
   * default that ships to a Persian panel.
   */
  action?: { label: string; onSelect: () => void };
  /**
   * The title's heading level. Defaults to the level where the alert sits
   * (`heading-level.ts`). It was a fixed `<h4>`, which skipped a level under
   * every `<h2>` it was placed beneath — every catalogue cell among them.
   */
  level?: number;
}

/**
 * A condition that stays true, stated in the page.
 *
 * The tone is never the only carrier: each of the four draws a different
 * *shape*, which is what `a11y-rtl` asks for and what this component did not
 * do. It shipped `warning` and `info` as the same glyph — an "i" in a circle,
 * byte-for-byte the same path modulo four decimal places — so the two were
 * distinguishable by hue alone, on the pair where the difference is "you may
 * want to know" versus "this will bite you". `warning` is a triangle now, the
 * same shape `StatusToneGlyph` gives that tone in a chip.
 */
export const Alert = React.forwardRef<HTMLDivElement, AlertProps>(function Alert(
  { variant, title, message, link, action, level, className, ...props },
  ref,
) {
  const tone = TONE_CLASSES[variant];

  return (
    <div ref={ref} {...props} className={cn("rounded-panel border p-4", tone.container, className)}>
      <div className="flex items-start gap-3">
        <div className={cn("-mt-0.5 shrink-0", tone.icon)}>
          <AlertToneGlyph tone={variant} />
        </div>

        <div>
          <Heading level={level} className="text-foreground mb-1 text-sm font-semibold">
            {title}
          </Heading>

          {typeof message === "string" ? (
            <p className="text-foreground-muted leading-prose text-sm">{message}</p>
          ) : (
            <div className="text-foreground-muted leading-prose text-sm">{message}</div>
          )}

          {(link || action) && (
            // One row, so a link and a remedy sit together rather than
            // stacking — and `flex-wrap`, because the two sets of words are
            // the caller's and Persian is the longer of the two languages
            // this base ships.
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {action && (
                <Button size="sm" variant="outline" onClick={action.onSelect}>
                  {action.label}
                </Button>
              )}
              {link && (
                <Link
                  href={link.href}
                  className="text-primary-strong focus-visible:outline-ring inline-block text-sm font-medium underline focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  {link.text}
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

/**
 * Four shapes at 24px, drawn rather than recoloured.
 *
 * Hidden from assistive technology: the title beside it says the same thing,
 * and a banner that announces "warning warning" is worse than one that
 * announces it once.
 */
function AlertToneGlyph({ tone }: { tone: AlertTone }) {
  const shared = {
    className: "fill-current",
    width: 24,
    height: 24,
    viewBox: "0 0 24 24",
    xmlns: "http://www.w3.org/2000/svg",
    "aria-hidden": true,
  } as const;

  switch (tone) {
    // A tick inside a ring.
    case "success":
      return (
        <svg {...shared}>
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M3.70186 12.0001C3.70186 7.41711 7.41711 3.70186 12.0001 3.70186C16.5831 3.70186 20.2984 7.41711 20.2984 12.0001C20.2984 16.5831 16.5831 20.2984 12.0001 20.2984C7.41711 20.2984 3.70186 16.5831 3.70186 12.0001ZM12.0001 1.90186C6.423 1.90186 1.90186 6.423 1.90186 12.0001C1.90186 17.5772 6.423 22.0984 12.0001 22.0984C17.5772 22.0984 22.0984 17.5772 22.0984 12.0001C22.0984 6.423 17.5772 1.90186 12.0001 1.90186ZM15.6197 10.7395C15.9712 10.388 15.9712 9.81819 15.6197 9.46672C15.2683 9.11525 14.6984 9.11525 14.347 9.46672L11.1894 12.6243L9.6533 11.0883C9.30183 10.7368 8.73198 10.7368 8.38051 11.0883C8.02904 11.4397 8.02904 12.0096 8.38051 12.3611L10.553 14.5335C10.7217 14.7023 10.9507 14.7971 11.1894 14.7971C11.428 14.7971 11.657 14.7023 11.8257 14.5335L15.6197 10.7395Z"
          />
        </svg>
      );
    // An exclamation inside a ring: bar above, dot below.
    case "danger":
      return (
        <svg {...shared}>
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M20.3499 12.0004C20.3499 16.612 16.6115 20.3504 11.9999 20.3504C7.38832 20.3504 3.6499 16.612 3.6499 12.0004C3.6499 7.38881 7.38833 3.65039 11.9999 3.65039C16.6115 3.65039 20.3499 7.38881 20.3499 12.0004ZM11.9999 22.1504C17.6056 22.1504 22.1499 17.6061 22.1499 12.0004C22.1499 6.3947 17.6056 1.85039 11.9999 1.85039C6.39421 1.85039 1.8499 6.3947 1.8499 12.0004C1.8499 17.6061 6.39421 22.1504 11.9999 22.1504ZM13.0008 16.4753C13.0008 15.923 12.5531 15.4753 12.0008 15.4753L11.9998 15.4753C11.4475 15.4753 10.9998 15.923 10.9998 16.4753C10.9998 17.0276 11.4475 17.4753 11.9998 17.4753L12.0008 17.4753C12.5531 17.4753 13.0008 17.0276 13.0008 16.4753ZM11.9998 6.62898C12.414 6.62898 12.7498 6.96476 12.7498 7.37898L12.7498 13.0555C12.7498 13.4697 12.414 13.8055 11.9998 13.8055C11.5856 13.8055 11.2498 13.4697 11.2498 13.0555L11.2498 7.37898C11.2498 6.96476 11.5856 6.62898 11.9998 6.62898Z"
          />
        </svg>
      );
    // A triangle, which is the one shape here that is not a circle — and the
    // same shape this tone gets in a chip.
    case "warning":
      return (
        <svg {...shared}>
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M12.0001 2.6001C12.3199 2.6001 12.6154 2.77009 12.7761 3.0466L22.7761 20.2466C22.9371 20.5236 22.9376 20.8655 22.7773 21.1429C22.617 21.4204 22.3208 21.5913 22.0001 21.5913H2.00006C1.67934 21.5913 1.38311 21.4204 1.22283 21.1429C1.06254 20.8655 1.06301 20.5236 1.22406 20.2466L11.2241 3.0466C11.3847 2.77009 11.6802 2.6001 12.0001 2.6001ZM12.0001 5.59093L3.56308 20.0913H20.4371L12.0001 5.59093Z"
          />
          <path d="M12.0001 9.30005C12.4143 9.30005 12.7501 9.63584 12.7501 10.05V14.05C12.7501 14.4643 12.4143 14.8001 12.0001 14.8001C11.5859 14.8001 11.2501 14.4643 11.2501 14.05V10.05C11.2501 9.63584 11.5859 9.30005 12.0001 9.30005Z" />
          <path d="M11.0001 17.05C11.0001 16.4978 11.4478 16.05 12.0001 16.05H12.0011C12.5534 16.05 13.0011 16.4978 13.0011 17.05C13.0011 17.6023 12.5534 18.05 12.0011 18.05H12.0001C11.4478 18.05 11.0001 17.6023 11.0001 17.05Z" />
        </svg>
      );
    // A lower-case i inside a ring: dot above, bar below.
    case "info":
      return (
        <svg {...shared}>
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M3.6501 11.9996C3.6501 7.38803 7.38852 3.64961 12.0001 3.64961C16.6117 3.64961 20.3501 7.38803 20.3501 11.9996C20.3501 16.6112 16.6117 20.3496 12.0001 20.3496C7.38852 20.3496 3.6501 16.6112 3.6501 11.9996ZM12.0001 1.84961C6.39441 1.84961 1.8501 6.39392 1.8501 11.9996C1.8501 17.6053 6.39441 22.1496 12.0001 22.1496C17.6058 22.1496 22.1501 17.6053 22.1501 11.9996C22.1501 6.39392 17.6058 1.84961 12.0001 1.84961ZM10.9992 7.52468C10.9992 8.07697 11.4469 8.52468 11.9992 8.52468H12.0002C12.5525 8.52468 13.0002 8.07697 13.0002 7.52468C13.0002 6.9724 12.5525 6.52468 12.0002 6.52468H11.9992C11.4469 6.52468 10.9992 6.9724 10.9992 7.52468ZM12.0002 17.371C11.586 17.371 11.2502 17.0352 11.2502 16.621V10.9445C11.2502 10.5303 11.586 10.1945 12.0002 10.1945C12.4144 10.1945 12.7502 10.5303 12.7502 10.9445V16.621C12.7502 17.0352 12.4144 17.371 12.0002 17.371Z"
          />
        </svg>
      );
  }
}
