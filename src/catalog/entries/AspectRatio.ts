import type { CatalogMeta } from "../types";

export const aspectRatioEntry: CatalogMeta = {
  name: "AspectRatio",
  importPath: "@/components/ui/aspect-ratio",
  sourcePath: "src/components/ui/aspect-ratio.tsx",
  kind: "layout",
  summary: "A box that holds its shape, so what goes in it takes up space before it arrives.",
  whenNotToUse:
    "Never around text. The block size is fixed, and Persian and English are not the same length, so a sentence that fits in one is clipped in the other — this is for content with dimensions of its own. For a YouTube video specifically, YouTubeEmbed carries the iframe's title, origin and allow-list, which are not a layout box's business. And Skeleton is not the alternative, it is the child: the point is that the placeholder and the image occupy the same space.",
  keywords: [
    "aspect ratio",
    "16:9",
    "thumbnail",
    "reserve space",
    "layout shift",
    "image box",
    "media placeholder",
    "square",
    "widescreen",
  ],
  skills: ["responsive", "loading-and-feedback", "component-standards", "performance-budget"],
  related: ["Skeleton", "YouTubeEmbed", "MediaField", "ChartCanvas"],
  variants: {
    ratio: ["1:1", "4:3", "3:2", "16:9", "21:9"],
  },
  states: ["default", "loading", "empty", "minimal", "long"],
  props: [
    {
      name: "ratio",
      type: '"1:1" | "4:3" | "3:2" | "16:9" | "21:9" | number',
      default: '"16:9"',
      description:
        "A named ratio, or the number only the server knows — ratio={media.width / media.height} is the case a Tailwind class cannot express, and the reason this is a component. Portrait has no name and is written as a number: ratio={3 / 4}. Anything unusable — NaN from a missing height, zero, negative, infinite — falls back to the default instead of collapsing the box, because an invalid aspect-ratio is dropped by CSS and the content then disappears with nothing reporting it.",
    },
    {
      name: "className",
      type: "string",
      description:
        "The radius, the border, and any cap on the size. The box has none of its own; overflow-hidden is already on it, so a radius here clips the child for free.",
    },
    {
      name: "children",
      type: "ReactNode",
      description:
        "Placed out of flow and filling the box, so tall content cannot push the ratio out — which is what a bare aspect-ratio utility does not guarantee inside a flex or grid parent. A child needs no size of its own; size-full and object-cover are still the right classes on an image.",
    },
  ],
  example: `<AspectRatio ratio="16:9" className="rounded-control">\n  {src ? (\n    <Image src={src} alt={t("preview")} fill className="object-cover" />\n  ) : (\n    <Skeleton className="size-full" />\n  )}\n</AspectRatio>`,
};
