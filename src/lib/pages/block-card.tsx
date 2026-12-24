"use client";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, type CardProps } from "@/components/ui/card";
import { Heading, HeadingLevelProvider } from "@/components/ui/heading-level";
import { cn } from "@/lib/cn";

/**
 * A block's head, as the boards draw it: the title at the start in the card's
 * smaller weight, its actions at the end as links. One row, inside the card,
 * and it wraps on a phone rather than pushing past the edge.
 */
export function BlockHeadRow({
  ruled = false,
  className,
  children,
}: {
  /** A line under it: for rows that follow, a list, a table or a timeline. */
  ruled?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4",
        ruled && "border-border border-b pb-3",
        className,
      )}
    >
      {children}
    </div>
  );
}

interface BlockHead {
  /** The title and the actions, built where the block is. */
  head: React.ReactNode;
  /** Called by the card that draws them, so the frame does not draw them too. */
  claim: () => void;
}

const BlockHeadContext = React.createContext<BlockHead | null>(null);

/** Hands a block's head to the card its own component draws, if it draws one. */
export function BlockHeadProvider({
  head,
  claim,
  children,
}: BlockHead & { children: React.ReactNode }) {
  const value = React.useMemo(() => ({ head, claim }), [head, claim]);
  return <BlockHeadContext.Provider value={value}>{children}</BlockHeadContext.Provider>;
}

/**
 * The card a hand-drawn block is drawn in, in place of a plain `Card`: inside a
 * block it opens with the block's title and actions, so they are inside the
 * card and not above it; anywhere else it is the plain card.
 */
export function BlockCard({
  ruled = false,
  children,
  ...props
}: CardProps & {
  /** A line under the head, for rows that follow. */
  ruled?: boolean;
}) {
  const block = React.useContext(BlockHeadContext);
  const claim = block?.claim;
  // Before the browser paints, so the head is never drawn twice.
  React.useLayoutEffect(() => claim?.(), [claim]);
  return (
    <Card {...props}>
      {block?.head && <BlockHeadRow ruled={ruled}>{block.head}</BlockHeadRow>}
      {children}
    </Card>
  );
}

/** A block's card with its head, for what the page draws itself. */
export function HeadedCard({
  head,
  ruled = false,
  className,
  children,
}: {
  head?: React.ReactNode;
  ruled?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className={className}>
      {head && <BlockHeadRow ruled={ruled}>{head}</BlockHeadRow>}
      {children}
    </Card>
  );
}

/**
 * A part of a view drawn by hand, drawn as a block is: one card whose head row
 * holds its title and actions, and the note under it. `flush` lets a table run
 * to the card's edges, under a line.
 */
export function SectionCard({
  title,
  actions,
  note,
  ruled,
  flush = false,
  className,
  children,
}: {
  title: string;
  /** Links, as the boards draw a card's actions: `look="link"` or `variant="link"`. */
  actions?: React.ReactNode;
  note?: React.ReactNode;
  ruled?: boolean;
  flush?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-3", className)}>
      <HeadedCard
        ruled={ruled ?? flush}
        className={cn(flush && "overflow-hidden pb-0")}
        head={
          <>
            <Heading className="text-theme-sm text-foreground font-semibold">{title}</Heading>
            {actions && <div className="flex flex-wrap items-center gap-1">{actions}</div>}
          </>
        }
      >
        {flush ? (
          <HeadingLevelProvider level="nested">{children}</HeadingLevelProvider>
        ) : (
          <CardContent>{children}</CardContent>
        )}
      </HeadedCard>
      {note && <p className="text-theme-sm text-foreground-muted leading-prose">{note}</p>}
    </section>
  );
}

/** The look of a card's action, as the boards draw one: words in the brand's colour. */
export const CARD_LINK = "text-primary-strong hover:text-primary-strong";

/** A card's action that goes elsewhere: a link that looks like the others in the head. */
export function CardLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Button asChild size="sm" variant="ghost" className={CARD_LINK}>
      <Link href={href}>{children}</Link>
    </Button>
  );
}
