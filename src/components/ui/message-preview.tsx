"use client";

import { Bell } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { cn } from "@/lib/cn";

/** The three places a message lands. */
export type MessageDevice = "mail" | "sms" | "push";

export interface MessagePreviewProps extends Omit<
  React.ComponentPropsWithoutRef<"figure">,
  "children"
> {
  device: MessageDevice;
  /** The body, one paragraph per line. Plain text: a template's markup is never rendered here. */
  lines: readonly string[];
  /** The subject of a mail, the title of a push. An SMS has none. */
  title?: string;
  /** Who it is from, where the channel shows one. */
  sender?: string;
}

/**
 * What a template will look like where it is read.
 *
 * It draws the **channel's frame and nothing the template said**: lines are
 * text, set with `dir="auto"` because a message is the product's words and not
 * the panel's — a Persian SMS in an English panel, or an order number opening a
 * Persian line, resolves its own direction. Nothing is cut: a preview that
 * ellipsises the sentence being checked has hidden the part under review.
 *
 * The figure is named by its channel ("Email preview"), so a page with three of
 * them is three things a screen reader can tell apart.
 */
export const MessagePreview = React.forwardRef<HTMLElement, MessagePreviewProps>(
  function MessagePreview({ device, lines, title, sender, className, ...props }, ref) {
    const t = useTranslations("message-preview");

    const body = lines.map((line, index) => (
      <p key={index} dir="auto" className="break-words">
        {line}
      </p>
    ));

    return (
      <figure
        ref={ref}
        aria-label={t(device)}
        {...props}
        className={cn("m-0 w-full max-w-md min-w-0", className)}
      >
        {device === "mail" && (
          <div className="border-border bg-surface rounded-surface overflow-hidden border">
            <div className="border-border bg-surface-raised flex flex-col gap-0.5 border-b px-4 py-3">
              {sender && (
                <p dir="auto" className="text-theme-xs text-foreground-muted break-words">
                  {t("from", { sender })}
                </p>
              )}
              {title && (
                <p dir="auto" className="text-theme-sm text-foreground font-semibold break-words">
                  {title}
                </p>
              )}
            </div>
            <div className="text-theme-sm text-foreground flex flex-col gap-3 px-4 py-4">
              {body}
            </div>
          </div>
        )}

        {device === "sms" && (
          <div className="flex flex-col gap-1">
            {sender && (
              <p dir="auto" className="text-theme-xs text-foreground-muted px-1 break-words">
                {sender}
              </p>
            )}
            <div className="bg-surface-raised text-theme-sm text-foreground rounded-panel flex flex-col gap-2 px-4 py-3">
              {body}
            </div>
          </div>
        )}

        {device === "push" && (
          <div className="border-border bg-surface rounded-panel shadow-theme-sm flex gap-3 border p-3">
            <span
              aria-hidden="true"
              className="bg-primary-subtle text-primary-strong rounded-control flex size-9 shrink-0 items-center justify-center"
            >
              <Bell className="size-4" />
            </span>
            <div className="text-theme-sm text-foreground flex min-w-0 flex-col gap-1">
              {sender && (
                <p dir="auto" className="text-theme-xs text-foreground-muted break-words">
                  {sender}
                </p>
              )}
              {title && (
                <p dir="auto" className="font-semibold break-words">
                  {title}
                </p>
              )}
              {body}
            </div>
          </div>
        )}
      </figure>
    );
  },
);
