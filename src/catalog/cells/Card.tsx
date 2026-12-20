import { MoreHorizontal } from "lucide-react";
import Image from "next/image";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardMedia,
  CardTarget,
  CardTitle,
  type CardTone,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { sampleImage } from "@/catalog/fixtures";
import { is, type CatalogRenderer } from "../cell-kit";

export const cardCell: CatalogRenderer = ({ state, variant, t }) => {
  const tone = (variant.tone ?? "neutral") as CardTone;

  // `hover`, `focus-visible` and `active` belong to the pointer and the
  // keyboard, so the catalogue renders the real control and says *try it*.
  // `disabled` sits with them because it is the same card in the state that
  // turns those three off — showing it anywhere else would separate the
  // affordance from its absence.
  if (is(state, "hover", "focus-visible", "active", "disabled")) {
    return (
      <Card tone={tone} interactive disabled={is(state, "disabled")} className="w-full">
        {/*
         * A `CardTarget` in the title, not the card handed to a `<button>`
         *. A button takes phrasing content only, so the card's title
         * stopped being a heading inside it and its `<div>`s were block
         * elements where none are allowed. The target stretches over the card;
         * the heading stays a heading around it.
         */}
        <CardHeader>
          <CardTitle>
            <CardTarget disabled={is(state, "disabled")}>{t("card-title")}</CardTarget>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <CardDescription>{t("card-description")}</CardDescription>
        </CardContent>
      </Card>
    );
  }

  if (is(state, "minimal")) {
    // A title and nothing else. The block rhythm lives on the card rather than
    // on the slots, so this has to come out with even padding and no stray
    // gap — which is what a scheme with padding on every slot gets wrong.
    return (
      <Card tone={tone} className="w-full">
        <CardHeader>
          <CardTitle>{t("card-title")}</CardTitle>
        </CardHeader>
      </Card>
    );
  }

  if (is(state, "loading")) {
    return (
      <Card tone={tone} className="w-full">
        {/*
         * The media's own placeholder is the ratio box itself: the skeleton and
         * the image it gives way to occupy exactly the same space, so nothing
         * moves when the picture lands.
         */}
        <CardMedia ratio="16:9">
          <Skeleton className="size-full rounded-none" />
        </CardMedia>
        <CardHeader>
          <Skeleton className="h-4 w-1/2" />
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-2/3" />
        </CardContent>
      </Card>
    );
  }

  if (is(state, "empty")) {
    // Empty is `Section`'s and `EmptyState`'s, held *inside* the card rather
    // than by it. That composition is the point of the cell: a card with no
    // states of its own is not a card that cannot be empty.
    return (
      <Card tone={tone} className="w-full">
        <CardHeader>
          <CardTitle>{t("card-title")}</CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            title={t("empty-title")}
            description={t("empty-body")}
            action={
              <Button size="sm" variant="outline">
                {t("empty-action")}
              </Button>
            }
            className="w-full"
          />
        </CardContent>
      </Card>
    );
  }

  const long = is(state, "long");

  return (
    <Card tone={tone} className="w-full">
      <CardMedia ratio="16:9">
        <Image
          src={sampleImage.src}
          alt={t("image-alt")}
          width={sampleImage.width}
          height={sampleImage.height}
          // Eager for the same reason `AspectRatio`'s cell is: the visual gate
          // waits for images to settle, and a lazy one below the fold fires
          // neither `load` nor `error`, so the run photographs an empty box.
          loading="eager"
          className="size-full object-cover"
        />
      </CardMedia>

      <CardHeader>
        <CardTitle>{long ? t("card-long-title") : t("card-title")}</CardTitle>
        <CardAction>
          {/*
           * A real control with a real name. The sources hung a `title`
           * attribute on a bare button and called that a label — a tooltip on
           * hover is not a name, and on a touch screen it is nothing at all.
           */}
          <Button size="sm" variant="ghost" aria-label={t("actions")}>
            <MoreHorizontal className="size-4" aria-hidden />
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent>
        <CardDescription>{long ? t("long-body") : t("card-description")}</CardDescription>
      </CardContent>

      <CardFooter>
        <Button size="sm">{t("open")}</Button>
        {/*
         * The second button only in `long`: the footer wraps rather than
         * overflowing, and one button never proves that. Persian labels at a
         * card's width on a phone are exactly where a non-wrapping footer takes
         * the page's horizontal scroll with it.
         */}
        {long && (
          <Button size="sm" variant="outline">
            {t("card-long-action")}
          </Button>
        )}
      </CardFooter>
    </Card>
  );
};
