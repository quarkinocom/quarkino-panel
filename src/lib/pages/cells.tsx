"use client";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { Avatar } from "@/components/ui/avatar";
import { MissingValue } from "@/components/ui/missing-value";
import { RelativeTime } from "@/components/ui/relative-time";
import { StatusChip } from "@/components/ui/status-chip";
import { cn } from "@/lib/cn";
import { displayText, formatNumber, identifierProps, scriptDirection } from "@/lib/format";

import type { CellValue, Chip, Titled } from "./binding";
import { PageIcon, type PageIconName } from "./icons";
import type { ColumnKind } from "./schema";

const isChip = (value: object): value is Chip => "tone" in value;

/** One address and nothing else: a local part, an `@`, and a domain with a dot. */
/** How long a code may be and still be kept on one line. */
const WHOLE_CODE = 20;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Chips({ chips }: { chips: readonly Chip[] }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {chips.map((chip) => (
        <StatusChip key={chip.label} tone={chip.tone}>
          {/* A name or a version keeps its own order in the other direction. */}
          <bdi>{chip.label}</bdi>
        </StatusChip>
      ))}
    </span>
  );
}

/**
 * A row's picture, or the file's sign where the picture cannot be had: a
 * server that answers with an error, or refuses to be drawn on this page, would
 * otherwise leave the browser's broken-image mark in every row.
 */
function Thumbnail({ src, icon }: { src: string; icon: PageIconName }) {
  const [failed, setFailed] = React.useState<string | null>(null);
  if (failed === src) return <PageIcon name={icon} className="size-4" />;
  return (
    // The name beside it says what it is. Through `<img>` and never inline: an
    // SVG is a script container.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      loading="lazy"
      onError={() => setFailed(src)}
      className="size-full object-cover"
    />
  );
}

/**
 * A person's initial before their name, as the board draws a list's author.
 * Beside the name it says nothing more, so it is silent; a phone's card,
 * which the board draws without it, leaves it out.
 */
function Person({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      {/* Initials only: a server's picture would go through `next/image`,
          which draws no host it was not told about. */}
      <Avatar name={name} size="small" decorative className="shrink-0 max-md:hidden" />
      {children}
    </span>
  );
}

/** One value, the way its column asks for it. */
export function Cell({ kind, value }: { kind: ColumnKind; value: CellValue }) {
  const t = useTranslations("pages");
  const locale = useLocale();

  if (value === null || value === undefined || value === "") {
    return <MissingValue reason={t("not-set")} />;
  }
  // A `toggle` nobody bound an action to is read, not switched.
  if (typeof value === "boolean") return <>{t(value ? "yes" : "no")}</>;
  if (typeof value === "object") {
    if (Array.isArray(value)) {
      if (value.length === 0) return <MissingValue reason={t("not-set")} />;
      const chips = value as readonly Chip[];
      // A text column says several names as a line of words, joined the way
      // the reader's language joins a list; each name keeps its own direction.
      if (kind === "text") {
        const parts = new Intl.ListFormat(locale, { type: "unit", style: "short" }).formatToParts(
          chips.map(({ label }) => label),
        );
        return (
          <span>
            {parts.map((part, at) =>
              part.type === "element" ? <bdi key={at}>{part.value}</bdi> : part.value,
            )}
          </span>
        );
      }
      return <Chips chips={chips} />;
    }
    const one = value as Chip | Titled;
    if (isChip(one)) return <Chips chips={[one]} />;
    // Each line keeps the row's side, and only its words take their own
    // direction: a line that were `dir="auto"` itself would put "VAT 22%" on
    // the left of a Persian row, since `start` is then its own.
    const words = (
      <span
        // Said, not inherited: a fact's value sits in a `dir="auto"`, which reads
        // past isolated words, and so finds no direction of its own here.
        dir={locale.startsWith("fa") ? "rtl" : "ltr"}
        className="flex min-w-0 flex-col"
      >
        <span className="text-foreground text-start font-medium">
          <bdi>{one.title}</bdi>
        </span>
        {one.subtitle && (
          <span
            title={one.brief ? one.subtitle : undefined}
            className={cn(
              "text-theme-xs text-foreground-muted text-start",
              one.brief && "line-clamp-1",
            )}
          >
            {/* A Persian line keeps the page's direction, a Latin key in it isolated:
                `<bdi>` would turn one that opens on a key left to right. Any other
                line is as it came: a currency's sample price keeps its own marks. */}
            {locale.startsWith("fa") && scriptDirection(one.subtitle) === "rtl" ? (
              <span>{displayText(one.subtitle, { locale })}</span>
            ) : (
              <bdi>{one.subtitle}</bdi>
            )}
          </span>
        )}
      </span>
    );
    if (kind === "person") {
      return <Person name={one.title}>{words}</Person>;
    }
    if (kind !== "thumb") return words;
    return (
      <span className="flex min-w-0 items-center gap-3">
        <span className="bg-surface-raised text-foreground-muted rounded-item grid size-10 shrink-0 place-items-center overflow-hidden">
          {one.image ? (
            <Thumbnail src={one.image} icon={one.icon ?? "file"} />
          ) : (
            <PageIcon name={one.icon ?? "file"} className="size-4" />
          )}
        </span>
        {words}
      </span>
    );
  }
  if (typeof value === "number") {
    return <span className="tabular-nums">{formatNumber(value, { locale })}</span>;
  }
  // Already written by `reading.money`, with the currency that came with it.
  if (kind === "money") return <bdi className="tabular-nums">{value}</bdi>;
  if (kind === "date") return <RelativeTime value={value} />;
  // An email address is read as words, as the boards draw it, wherever the
  // spec drew it as code: the code look (monospace) is for ids and keys. It
  // still reads left to right in a Persian page.
  // Inline and isolated, not a box of its own: a box in the other direction
  // starts its words at its own side, so on a narrow row a Latin name began in
  // the middle of a Persian one. Isolated words start at the row's side.
  if (kind === "code" && EMAIL.test(value)) {
    return (
      <bdi dir="ltr" className="wrap-anywhere">
        {value}
      </bdi>
    );
  }
  if (kind === "code") {
    const identifier = identifierProps();
    return (
      <bdi
        dir={identifier.dir}
        className={cn(
          // A number somebody reads out stays whole; a long key may break anywhere.
          value.length <= WHOLE_CODE ? "whitespace-nowrap" : "wrap-anywhere",
          identifier.className,
        )}
      >
        {value}
      </bdi>
    );
  }
  const text = (
    <span dir="auto" className={cn(kind === "title" && "text-foreground font-medium")}>
      {value}
    </span>
  );
  return kind === "person" ? <Person name={value}>{text}</Person> : text;
}
