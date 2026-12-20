import type { CatalogMeta } from "../types";

export const youTubeEmbedEntry: CatalogMeta = {
  name: "YouTubeEmbed",
  importPath: "@/components/ui/youtube-embed",
  sourcePath: "src/components/ui/youtube-embed.tsx",
  kind: "primitive",
  summary:
    "A YouTube video at a fixed aspect ratio, behind a play button: nothing loads from YouTube until it is pressed, and then only from its privacy-enhanced host.",
  whenNotToUse:
    "For a video the product hosts, an embed of someone else's player is the wrong shape — pressing play still sends the viewer's request to a third party. The mode is not a prop on purpose: a frame that loads on render sets YouTube's cookies on every page that draws it, which is the one thing in an admin panel that would need a consent notice.",
  keywords: [
    "video",
    "embed",
    "youtube",
    "iframe",
    "media",
    "click to load",
    "privacy",
    "third-party cookies",
  ],
  skills: ["performance-budget", "security-review"],
  related: ["AspectRatio"],
  variants: { aspectRatio: ["16:9", "4:3", "21:9", "1:1"] },
  states: ["default"],
  props: [
    {
      name: "videoId",
      type: "string",
      required: true,
      description:
        "The id, not a full URL. It is escaped into the path, so an id carrying a `/` or a `?` cannot reach a different one.",
    },
    {
      name: "title",
      type: "string",
      required: true,
      description:
        'An iframe without a title announces as “frame”. Required with no default, and it was not: the component shipped `title = "YouTube video"`, which satisfied the requirement in English with a name that says nothing about the video.',
    },
  ],
  example: `<YouTubeEmbed videoId="dQw4w9WgXcQ" title="Product tour" aspectRatio="16:9" />`,
};
