"use client";

import React, { useId, useState } from "react";
import { Play } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/cn";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import type { NamedAspectRatio } from "@/components/ui/aspect-ratio-value";
import { ICON_HALO } from "@/components/ui/icon-halo";
import { youTubeEmbedSrc } from "@/components/ui/youtube-embed-src";

/**
 * The four this component offers, which is a subset of the box's own set.
 *
 * Narrower on purpose: these are the shapes a hosted video actually comes in,
 * and offering `3:2` here would invite a letterboxed frame nobody wanted.
 */
type YouTubeAspectRatio = Extract<NamedAspectRatio, "16:9" | "4:3" | "21:9" | "1:1">;

interface YouTubeEmbedProps {
  videoId: string;
  aspectRatio?: YouTubeAspectRatio;
  /**
   * The frame's accessible name, already translated. Required with no
   * default, for the reason `Progress.label` is: a default satisfies every
   * check that only counts attributes while announcing the same meaningless
   * name to everyone, and it does it in one language.
   */
  title: string;
  className?: string;
}

/**
 * Moves focus into the player the moment it exists. The button that was
 * pressed has just been removed, and focus left on `<body>` is focus lost —
 * a keyboard user would start again from the top of the page. Module-level so
 * its identity is stable: an inline callback would run again on every render
 * and take focus back from wherever the operator had moved it.
 */
const focusOnMount = (frame: HTMLIFrameElement | null) => frame?.focus();

/**
 * **Nothing is loaded from YouTube until somebody presses play**.
 *
 * The frame used to render straight away, from `www.youtube.com`, which set
 * YouTube's cookies on every page that drew one — the only thing in an admin
 * panel that would otherwise need a consent notice. So the component draws a
 * facade first: a button on the panel's own surface, with no poster, because a
 * thumbnail from YouTube's image host is itself the third-party request this
 * exists to defer. Pressing it mounts the player from the privacy-enhanced
 * host with autoplay on, so one press plays.
 */
const YouTubeEmbed: React.FC<YouTubeEmbedProps> = ({
  videoId,
  aspectRatio = "16:9",
  title,
  className = "",
}) => {
  const t = useTranslations("video-embed");
  const [playing, setPlaying] = useState(false);
  const noticeId = useId();

  return (
    // Through `AspectRatio` rather than through a private map of four ratios
    // to four Tailwind classes. Two things that map could not do and this
    // does: the ratio survives being a flex or grid item, and there is one
    // description of what "16:9" means in the repo instead of two that can
    // drift.
    <AspectRatio ratio={aspectRatio} className={cn("rounded-control", className)}>
      {playing ? (
        <iframe
          ref={focusOnMount}
          src={youTubeEmbedSrc(videoId)}
          title={title}
          allow="autoplay; clipboard-write; encrypted-media; picture-in-picture"
          allowFullScreen
          className="h-full w-full border-0"
        />
      ) : (
        // The notice sits beside the button rather than inside it: text inside
        // a button is its visible label, and a label that says more than the
        // name fails 2.5.3 whether or not it is hidden from the tree.
        <div className="rounded-control border-border bg-surface-sunken flex h-full w-full flex-col items-center justify-center gap-1 overflow-hidden border p-2 text-center">
          <button
            type="button"
            onClick={() => setPlaying(true)}
            // A message rather than a hidden word beside the title, so a
            // translation decides where the title goes. The visible title is
            // inside the name, which is what 2.5.3 asks of a label.
            aria-label={t("play", { title })}
            aria-describedby={noticeId}
            className="rounded-control text-foreground hover:bg-surface-raised focus-visible:outline-ring flex max-w-full min-w-0 items-center gap-2 p-1 pe-2 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <span className={cn(ICON_HALO, "bg-primary text-on-primary size-8")}>
              <Play aria-hidden="true" className="size-4" />
            </span>
            <span className="text-theme-sm line-clamp-2 min-w-0 text-start font-medium">
              {title}
            </span>
          </button>
          {/* Read as the button's description: the name says what pressing
              does, this says what it costs. */}
          <p id={noticeId} className="text-theme-xs text-foreground-muted line-clamp-2">
            {t("notice")}
          </p>
        </div>
      )}
    </AspectRatio>
  );
};

export default YouTubeEmbed;
