import Image from "next/image";

import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { sampleImage } from "@/catalog/fixtures";
import { is, type CatalogRenderer } from "../cell-kit";

export const hoverCardCell: CatalogRenderer = ({ state, t }) => (
  <HoverCard>
    <HoverCardTrigger asChild>
      <button type="button" className="text-primary-strong text-sm underline">
        {t("hover-me")}
      </button>
    </HoverCardTrigger>
    {is(state, "long") ? (
      // The treatment the source block is: a picture running to the edge, and
      // a heading and a sentence under it. `p-0` is the caller's half — the
      // corners are the card's, which is why `overflow` moved into the
      // component rather than being pasted here.
      <HoverCardContent className="p-0">
        <Image
          src={sampleImage.src}
          alt={t("image-alt")}
          width={sampleImage.width}
          height={sampleImage.height}
          // Eager for the reason `Card`'s cell is: the visual gate waits for
          // images to settle, and a lazy one fires neither `load` nor `error`.
          loading="eager"
          className="h-auto w-full"
        />
        <div className="flex flex-col gap-2 p-3">
          <p className="text-theme-sm text-foreground font-medium">{t("card-title")}</p>
          <p className="text-theme-xs text-foreground-muted">{t("card-description")}</p>
        </div>
      </HoverCardContent>
    ) : (
      <HoverCardContent>
        <p className="text-theme-sm text-foreground-muted">{t("panel-body")}</p>
      </HoverCardContent>
    )}
  </HoverCard>
);
