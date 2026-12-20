import Image from "next/image";

import { AspectRatio } from "@/components/ui/aspect-ratio";
import { Skeleton } from "@/components/ui/skeleton";
import { sampleImage } from "@/catalog/fixtures";
import { is, type CatalogRenderer } from "../cell-kit";

export const aspectRatioCell: CatalogRenderer = ({ state, variant, t }) => {
  const ratio = (variant.ratio ?? "16:9") as "16:9";

  // `minimal` is the container state that matters here: the box is the same
  // shape at 6rem as at full width, and a ratio that only survives at one size
  // is not a ratio.
  const width = is(state, "minimal") ? "w-24" : "w-full max-w-sm";

  return (
    <div className={width}>
      <AspectRatio
        ratio={ratio}
        className={
          // Dashed only where there is nothing inside. `surface-sunken` and
          // `background` are the *same value* in both themes — measured:
          // #f9fafb and #101828 — so a well painted on a page background is
          // invisible, and this frame is a page background. On a card, which is
          // where `MediaField` and `Avatar` put their wells, it reads without
          // help. The radius is the cell's: the component has none of its own,
          // deliberately.
          is(state, "empty")
            ? "border-border-strong rounded-control border border-dashed"
            : "rounded-control"
        }
      >
        {is(state, "loading") ? <Skeleton className="size-full rounded-none" /> : null}

        {is(state, "long") ? (
          // The boundary, shown rather than described. A ratio box has a fixed
          // block size, so text that grows is clipped — which is exactly why
          // `whenNotToUse` says never to put any in one.
          <p className="text-theme-sm text-foreground-muted p-3">{t("long-body")}</p>
        ) : null}

        {is(state, "default", "minimal") ? (
          <Image
            src={sampleImage.src}
            alt={t("image-alt")}
            width={sampleImage.width}
            height={sampleImage.height}
            // Eager, against `next/image`'s default. Ten cells on this page put
            // eight of these below the fold, and a lazy image that has not
            // started loading fires neither `load` nor `error` — so `settle()`
            // in the E2E fixtures waits out its cap and photographs an empty
            // box. Deterministic beats frugal for one file requested ten times.
            loading="eager"
            className="size-full object-cover"
          />
        ) : null}
      </AspectRatio>
    </div>
  );
};
