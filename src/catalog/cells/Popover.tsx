import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Popover,
  PopoverBody,
  PopoverContent,
  PopoverFooter,
  PopoverHeader,
  PopoverMedia,
  PopoverTrigger,
} from "@/components/ui/popover";
import { is, type CatalogRenderer } from "../cell-kit";

/**
 * Stands in for the hero image the sources put here.
 *
 * A token-painted block rather than a picture, and not only because a
 * catalogue cell reaches no network: the whole point of `PopoverMedia` being
 * the region and nothing else is that what goes inside it is the fork's, and
 * whatever it is has no contrast anybody can check. Showing a photo here would
 * quietly demonstrate the arrangement this port declined to ship.
 */
const mediaGlyph = (
  <div className="bg-surface-raised flex h-24 items-center justify-center">
    <svg
      aria-hidden="true"
      className="text-foreground-subtle h-8 w-8"
      viewBox="0 0 24 24"
      fill="none"
    >
      <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="8.5" cy="10" r="1.5" fill="currentColor" />
      <path d="M4 17l5-5 4 4 3-2 4 3" stroke="currentColor" strokeWidth="1.6" fill="none" />
    </svg>
  </div>
);

export const popoverCell: CatalogRenderer = ({ state, variant, t }) => {
  const size = (variant.size ?? "md") as "sm" | "md" | "lg";
  const sections = variant.layout === "sections";

  const body = is(state, "long") ? t("panel-body").repeat(12) : t("panel-body");

  if (!sections) {
    return (
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm">
            {t("open")}
          </Button>
        </PopoverTrigger>
        {/* No header here, so the panel names itself. `popover-labelling`
            keeps this `aria-label` precisely because nothing outranks it. */}
        <PopoverContent size={size} aria-label={t("panel-title")}>
          {is(state, "empty") ? (
            <EmptyState
              title={t("panel-empty")}
              description={t("panel-empty-body")}
              action={null}
            />
          ) : (
            <p className="text-theme-sm text-foreground-muted">
              {is(state, "minimal") ? t("panel-title") : body}
            </p>
          )}
        </PopoverContent>
      </Popover>
    );
  }

  const minimal = is(state, "minimal");
  const empty = is(state, "empty");

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm">
          {t("open")}
        </Button>
      </PopoverTrigger>
      <PopoverContent layout="sections" size={size}>
        {/* Absent on the two states that exist to show the panel with as
            little in it as possible. */}
        {!minimal && !empty && <PopoverMedia>{mediaGlyph}</PopoverMedia>}
        <PopoverHeader
          title={t("panel-title")}
          description={minimal ? undefined : t("panel-description")}
          closeLabel={t("close")}
        />
        <PopoverBody scroll>
          {empty ? (
            <EmptyState
              title={t("panel-empty")}
              description={t("panel-empty-body")}
              // Required, and passed as nothing on purpose: a panel opened to
              // read something is not a place to put the button that fills it.
              action={null}
            />
          ) : (
            <p className="text-theme-sm text-foreground-muted">{body}</p>
          )}
        </PopoverBody>
        {!minimal && (
          <PopoverFooter>
            <Button variant="outline" size="sm">
              {t("panel-action")}
            </Button>
          </PopoverFooter>
        )}
      </PopoverContent>
    </Popover>
  );
};
