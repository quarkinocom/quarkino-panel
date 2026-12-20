import Image from "next/image";

import { sampleGallery } from "@/catalog/fixtures";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import { Carousel, CarouselSlide, type CarouselIndicator } from "@/components/ui/carousel";
import { Skeleton } from "@/components/ui/skeleton";
import { is, type CatalogRenderer } from "../cell-kit";

export const carouselCell: CatalogRenderer = ({ state, variant, t }) => {
  const indicator = (variant.indicator ?? "none") as CarouselIndicator;
  const label = t("carousel-label");

  // The whole deck, one slide, or none. `empty` and `minimal` are the two
  // states that decide whether the controls are drawn at all, which is the one
  // behaviour of this component a screenshot can be asked about.
  const pictures = is(state, "empty")
    ? []
    : is(state, "minimal")
      ? sampleGallery.slice(0, 1)
      : sampleGallery;

  if (is(state, "long")) {
    return (
      <Carousel label={label} indicator={indicator}>
        {sampleGallery.map((picture) => (
          // The boundary a fixed-height carousel would get wrong: three slides
          // of prose, so the track has to take the tallest and hold it for the
          // other two. Written out three times rather than once because a deck
          // of one long slide proves nothing about the other two.
          <CarouselSlide key={picture.src} className="p-1">
            <p className="text-theme-sm text-foreground-muted">{t("carousel-long")}</p>
          </CarouselSlide>
        ))}
      </Carousel>
    );
  }

  return (
    <Carousel
      label={label}
      indicator={indicator}
      className={
        // Dashed only where there is nothing inside, for the reason
        // `AspectRatio`'s empty cell carries one: an empty track has no height
        // of its own, and a component that correctly draws nothing is
        // indistinguishable from one that failed to render.
        is(state, "empty")
          ? "border-border-strong rounded-control min-h-24 border border-dashed"
          : undefined
      }
    >
      {pictures.map((picture) => (
        <CarouselSlide key={picture.src}>
          <AspectRatio ratio="16:9" className="rounded-control">
            {is(state, "loading") ? (
              <Skeleton className="size-full rounded-none" />
            ) : (
              <Image
                src={picture.src}
                alt={t("image-alt")}
                width={picture.width}
                height={picture.height}
                // Eager, against `next/image`'s default, for the reason
                // `AspectRatio`'s cell records: eighteen cells put most of
                // these below the fold, and a lazy image that has not started
                // loading fires neither `load` nor `error` — so `settle()` in
                // the E2E fixtures waits out its cap and photographs an empty
                // frame.
                loading="eager"
                className="size-full object-cover"
              />
            )}
          </AspectRatio>
        </CarouselSlide>
      ))}
    </Carousel>
  );
};
