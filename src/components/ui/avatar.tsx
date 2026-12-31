"use client";

import Image from "next/image";
import * as React from "react";

import { cn } from "@/lib/cn";

/**
 * The presence dot, and why it is a union rather than two loose props.
 *
 * `dataviz` and `design-system` both say the same thing: never encode by
 * colour alone. A green dot with no accessible name is exactly that, and the
 * catalogue entry claimed this one "carries a label" for a month while it
 * carried nothing. So the label is not optional beside the status — it is part
 * of the same shape, and omitting it is a type error rather than a review
 * comment nobody makes.
 *
 * The base has no word for "online" either. `i18n`: every word a person reads
 * comes from `messages/*.json`, and the caller is the only one holding a `t`.
 */
type AvatarStatus =
  | { status?: "none"; statusLabel?: never }
  | { status: "online" | "offline" | "busy"; statusLabel: string };

export type AvatarSize = "xsmall" | "small" | "medium" | "large" | "xlarge" | "xxlarge";

export type AvatarProps = AvatarStatus & {
  /**
   * The person's name. Required, and doing two jobs: it is the image's
   * alternative text, and it is what the fallback draws when there is no
   * image.
   */
  name: string;
  /** Absent, empty or broken all mean the same thing here: draw the initials. */
  src?: string | null;
  size?: AvatarSize;
  /**
   * The name is already written beside this avatar, so the avatar says nothing
   * about who it is: the image takes `alt=""` and the initials are
   * hidden, where on their own both announce `name`. Next to its own name the
   * announcement is a duplicate — *"Lindsey Curtis, image, Lindsey Curtis"* in
   * a table row, and the name twice over inside a control, whose accessible
   * name is every string in it.
   *
   * The presence dot is **not** hidden. It is the one thing the avatar says
   * that the name beside it does not, which is why this is a prop rather than
   * an `aria-hidden` wrapper: a wrapper takes the status down with the name.
   *
   * Inside `RecordIdentity` it is on by default, because a record's media and
   * its primary value are the same person; `decorative={false}` is the way out
   * for media that names something the row does not.
   */
  decorative?: boolean;
  className?: string;
};

const BesideName = React.createContext(false);

/**
 * Every `Avatar` under this is drawn beside the name it would announce, and is
 * `decorative` unless it says otherwise. `RecordIdentity` wraps its media slot
 * in one, so a caller cannot forget a prop it never writes — the same bargain
 * `FormField` makes for a label.
 */
export function AvatarBesideName({ children }: { children: React.ReactNode }) {
  return <BesideName.Provider value>{children}</BesideName.Provider>;
}

const sizeClasses: Record<AvatarSize, string> = {
  xsmall: "h-6 w-6 text-theme-xs",
  small: "h-8 w-8 text-theme-xs",
  medium: "h-10 w-10 text-theme-sm",
  large: "h-12 w-12 text-theme-sm",
  xlarge: "h-14 w-14 text-base",
  xxlarge: "h-16 w-16 text-lg",
};

/** `next/image` wants real pixels, and guessing them with `sizes="100vw"` downloads a page-wide file for a 40px circle. */
const sizePixels: Record<AvatarSize, number> = {
  xsmall: 24,
  small: 32,
  medium: 40,
  large: 48,
  xlarge: 56,
  xxlarge: 64,
};

const statusSizeClasses: Record<AvatarSize, string> = {
  xsmall: "h-1.5 w-1.5",
  small: "h-2 w-2",
  medium: "h-2.5 w-2.5",
  large: "h-3 w-3",
  xlarge: "h-3.5 w-3.5",
  xxlarge: "h-4 w-4",
};

/**
 * Off the semantic tier, like everything else. `offline` is
 * deliberately the muted foreground rather than a danger colour: not being
 * here is not a fault.
 */
const statusColorClasses = {
  online: "bg-success",
  offline: "bg-foreground-subtle",
  busy: "bg-warning",
} as const;

/**
 * Up to two initials, by code point rather than by character.
 *
 * `name.slice(0, 1)` splits a surrogate pair and renders half of it, and this
 * base ships in a locale where that is not hypothetical.
 */
function initialsOf(name: string): string {
  const [firstWord, ...rest] = name.trim().split(/\s+/).filter(Boolean);
  return `${leadingCodePoint(firstWord)}${leadingCodePoint(rest.at(-1))}`.toLocaleUpperCase();
}

/** A word's first code point, and nothing for a word that is not there. */
function leadingCodePoint(word: string | undefined): string {
  return word === undefined ? "" : (Array.from(word)[0] ?? "");
}

/**
 * A person's image, with initials when there is none.
 *
 * The fallback is the point. This shipped passing `src=""` straight to
 * `next/image`, which threw *"Image is missing required src property"* once per
 * cell — sixteen times on `/catalog/Avatar` — and drew an empty circle for
 * anyone who had not uploaded a photo. An avatar's *normal* case is a person
 * with no picture; a component that treats it as an error has the common path
 * and the exceptional one the wrong way round.
 */
export function Avatar({
  name,
  src,
  size = "medium",
  status = "none",
  statusLabel,
  decorative,
  className,
}: AvatarProps) {
  const besideName = React.useContext(BesideName);
  const hidden = decorative ?? besideName;
  // A `src` that arrived as "" or null is a person without a photo, not a
  // caller mistake, so it takes the same path as no `src` at all.
  const [broken, setBroken] = React.useState(false);
  const image = src && src.trim() !== "" && !broken ? src : null;

  return (
    // A `<span>`, and `block`: an avatar is drawn inside a table cell's
    // truncation `<span>`, a badge and a button, and every one of those takes
    // phrasing content only — a `<div>` there is an invalid content model, 72
    // times across four routes before this changed.
    <span className={cn("relative block shrink-0 rounded-full", sizeClasses[size], className)}>
      {image ? (
        <Image
          width={sizePixels[size]}
          height={sizePixels[size]}
          src={image}
          alt={hidden ? "" : name}
          onError={() => setBroken(true)}
          // A server's picture comes at a size of its own, from a host known only at run time.
          unoptimized={/^https?:/.test(image)}
          className="h-full w-full rounded-full object-cover"
        />
      ) : (
        <span
          // The initials are decoration once the name is the accessible name:
          // announcing "AL" after "Ada Lovelace" is noise. And when the name is
          // written beside the avatar, the name is too.
          {...(hidden ? { "aria-hidden": true } : { role: "img", "aria-label": name })}
          className="bg-primary-subtle text-primary-strong flex h-full w-full items-center justify-center rounded-full font-medium select-none"
        >
          <span aria-hidden="true">{initialsOf(name)}</span>
        </span>
      )}

      {status !== "none" && (
        <span
          role="img"
          aria-label={statusLabel}
          className={cn(
            "border-indicator border-background absolute end-0 bottom-0 rounded-full",
            statusSizeClasses[size],
            statusColorClasses[status],
          )}
        />
      )}
    </span>
  );
}

export default Avatar;
