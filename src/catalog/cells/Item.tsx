import { MoreHorizontal } from "lucide-react";

import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
  type ItemSize,
  type ItemVariant,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import {
  sampleIdentifier,
  samplePerson,
  sampleRowOne,
  sampleRowTwo,
  sampleRows,
} from "@/catalog/fixtures";
import { is, listGlyph, type CatalogRenderer } from "../cell-kit";

export const itemCell: CatalogRenderer = ({ state, variant, t }) => {
  const rowVariant = (variant.variant ?? "plain") as ItemVariant;
  const size = (variant.size ?? "md") as ItemSize;

  /*
   * Rules between the rows for the two grounds that have none of their own.
   * An `outline` row already draws a border on every side, and a rule between
   * two of those is the doubled line the prop's own description warns about —
   * so the cell demonstrates the pairing the component documents rather than
   * one arrangement under three headings.
   */
  const group = {
    separated: rowVariant !== "outline",
    "aria-label": t("item-list"),
    className: "w-full",
  };
  const row = { variant: rowVariant, size };

  if (is(state, "hover", "focus-visible", "active", "disabled")) {
    /*
     * The interactive form, and the rule it exists to make unavoidable: the
     * row is a real `<button>` handed over with `asChild`, and it carries **no**
     * `ItemActions`, because a control inside a control is invalid and the
     * inner one is unreachable. The source this was ported from puts a menu
     * button at the end of every row and gets away with it only because its
     * rows are not clickable.
     */
    const disabled = is(state, "disabled");
    return (
      <ItemGroup {...group}>
        {sampleRows.map((record) => (
          <Item key={record.id} {...row} interactive disabled={disabled} asChild>
            <button type="button" disabled={disabled}>
              {/* Decorative: the avatar's alternative text is the person's
                  name, and the row's title is the person's name. Inside a
                  control every string is folded into one accessible name, so
                  without this the row announces the name twice. */}
              <ItemMedia>
                <Avatar name={record.name} size="small" decorative />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>{record.name}</ItemTitle>
                <ItemDescription>{record.project}</ItemDescription>
              </ItemContent>
            </button>
          </Item>
        ))}
      </ItemGroup>
    );
  }

  if (is(state, "loading")) {
    return (
      <ItemGroup {...group}>
        {[0, 1].map((index) => (
          <Item key={index} {...row}>
            {/* The placeholder is the same shape the avatar will be, so nothing
                moves when the row arrives — which is the whole point of a
                skeleton and what a spinner in a void cannot do. */}
            <ItemMedia>
              <Skeleton className="rounded-control size-8" />
            </ItemMedia>
            <ItemContent className="gap-1.5">
              <Skeleton className="h-3.5 w-2/5" />
              <Skeleton className="h-3 w-3/5" />
            </ItemContent>
          </Item>
        ))}
      </ItemGroup>
    );
  }

  if (is(state, "minimal")) {
    // A title and nothing else. No media, no second line, no actions — the
    // row's padding and rhythm have to come out even without any of them,
    // which is what a scheme with padding on every slot gets wrong.
    return (
      <ItemGroup {...group}>
        {sampleRows.map((record) => (
          <Item key={record.id} {...row}>
            <ItemContent>
              <ItemTitle>{record.name}</ItemTitle>
            </ItemContent>
          </Item>
        ))}
      </ItemGroup>
    );
  }

  const long = is(state, "long");

  return (
    <ItemGroup {...group}>
      <Item {...row}>
        {/* Decorative for the same reason: the title beside it is this
            person's name, and an alternative text that repeats the text next
            to it is one more thing to listen to. */}
        <ItemMedia>
          <Avatar name={samplePerson.name} src={samplePerson.avatar} size="small" decorative />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>{long ? t("long-record") : samplePerson.name}</ItemTitle>
          {/*
           * An identifier with no break opportunity anywhere in it, which is
           * the shape that takes the page's horizontal scroll with it when a
           * flex child is missing `min-w-0` — the cause `responsive` names for
           * every sideways scroll in this repo, and the one the catalogue's own
           * gate now checks at four widths in both directions.
           */}
          <ItemDescription>{long ? sampleIdentifier : sampleRowOne.project}</ItemDescription>
        </ItemContent>
        <ItemActions>
          <Badge tone="success" size="sm">
            {t("status-online")}
          </Badge>
          <Button size="sm" variant="ghost" aria-label={t("more")}>
            <MoreHorizontal className="size-4" aria-hidden />
          </Button>
        </ItemActions>
      </Item>

      <Item {...row}>
        {/* The other media treatment: a bare glyph needs the box, because
            without one it reads as a stray mark rather than as the row's
            leading element. */}
        <ItemMedia variant="icon">
          <span aria-hidden>{listGlyph}</span>
        </ItemMedia>
        <ItemContent>
          <ItemTitle>{long ? t("long-label") : sampleRowTwo.name}</ItemTitle>
          <ItemDescription>{long ? t("long-record") : sampleRowTwo.project}</ItemDescription>
        </ItemContent>
        <ItemActions>
          <Button size="sm" variant="ghost">
            {t("view")}
          </Button>
        </ItemActions>
      </Item>
    </ItemGroup>
  );
};
