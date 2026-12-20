"use client";

import * as React from "react";

import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { sampleIdentifier, sampleOptions, samplePerson, sampleRows } from "@/catalog/fixtures";
import { is, type CatalogRenderer } from "../cell-kit";

type Appearance = { variant: "subtle"; tone: BadgeTone; size: "md" };

export const badgeCell: CatalogRenderer = ({ state, variant, t }) => {
  const tone = (variant.tone ?? "neutral") as BadgeTone;
  // Cast once, the way every cell does: the matrix hands the variants back as
  // strings, and one member of the union is enough to satisfy cva.
  const appearance: Appearance = {
    variant: (variant.variant ?? "subtle") as "subtle",
    tone,
    size: (variant.size ?? "md") as "md",
  };

  /*
   * The word matches the tone, so a grid of six reads as six badges rather
   * than as one word in six colours — `a11y-rtl`'s never-by-colour-alone
   * demonstrated on the caller's side rather than only written down.
   */
  const label = t(`tone-${tone}`);

  const chips = (labels: string[], disabled?: boolean) => (
    <RemovableChips
      // Remounted when the words change, which is what happens on every locale
      // switch: the list of chips is state, and state seeded from a prop keeps
      // the language it was seeded with.
      key={labels.join("|")}
      appearance={appearance}
      labels={labels}
      removeLabel={t("remove")}
      emptyLine={t("nothing-yet")}
      disabled={disabled}
    />
  );

  if (is(state, "loading")) {
    /*
     * What the source's spinning "Pending" badge becomes here: a Spinner as
     * the leading glyph, with the word beside it. `startIcon` rather than
     * `media` because a 14px spinner is smaller than the line box it sits in —
     * `media` is for the round thing that sets the badge's own height, and it
     * pulls the leading padding in to meet it.
     *
     * The spinner carries no label of its own: the word already says it, and
     * two announcements for one wait is worse than none.
     */
    return (
      <Badge {...appearance} startIcon={<Spinner size="sm" />}>
        {t("tone-progress")}
      </Badge>
    );
  }

  /*
   * A record identifier with no break opportunity anywhere in it, which is what
   * a filter chip carries the moment somebody has filtered on a key. The badge
   * caps at its container and ellipsises rather than growing past it — the
   * failure `responsive` names for every sideways scroll in this repo, and the
   * one the source's chip has, because it is `whitespace-nowrap` with nothing
   * bounding it.
   */
  if (is(state, "overflow")) return chips([sampleIdentifier]);

  /*
   * The other half of the pair: `long` is a filter row with a real day's
   * filtering in it, so it wraps to several lines and the cell grows. What is
   * being looked at here is the wrapping and the rhythm; what is being looked
   * at in `overflow` is one value against one box.
   */
  if (is(state, "long")) {
    return chips([
      ...sampleOptions.map((option) => option.label),
      ...sampleRows.map((record) => record.name),
      samplePerson.name,
      // One of them is a sentence rather than a name, and it is a *translated*
      // one — so the row is exercised in Persian as well as in Latin, which is
      // the half a fixture cannot cover. It is also the chip that truncates,
      // beside six that do not: a filter row is normally both at once.
      t("long-label"),
    ]);
  }

  if (is(state, "hover", "focus-visible", "active", "disabled")) {
    // The chip form, because the badge itself is not a target: the only thing
    // a pointer or a keyboard reaches here is the remove control.
    return chips(
      sampleOptions.map((option) => option.label),
      is(state, "disabled"),
    );
  }

  return (
    <div className={row}>
      <Badge {...appearance}>{label}</Badge>
      {/*
       * The other treatment the sources asked for: a person, as a token. The
       * avatar's alternative text is the name and the name is the text beside
       * it, so the circle is decoration here and says so — otherwise the chip
       * is read out twice.
       */}
      <Badge
        {...appearance}
        media={
          <Avatar name={samplePerson.name} src={samplePerson.avatar} size="xsmall" decorative />
        }
      >
        {samplePerson.name}
      </Badge>
    </div>
  );
};

/**
 * The row the chips sit in, and the `min-w-0` on it is load-bearing.
 *
 * `PreviewFrame` is `flex items-center justify-center`, so this row is a flex
 * item — and a flex item's `min-width` computes to `auto`, which resolves to
 * its content-based minimum and outranks the `max-w-full` on the badge inside
 * it. Measured before it was added: a 379px chip inside a 349px cell, with
 * `max-width: 100%` in its computed style the whole time. The badge carries
 * the same declaration for the same reason; a component can bound itself
 * against the width it is given and cannot bound the width it is given.
 */
const row = "flex min-w-0 flex-wrap items-center justify-center gap-2";

/**
 * A row of chips somebody can actually drop, because a remove control that
 * does nothing when it is pressed is a picture of one.
 *
 * The empty line is the source's own behaviour kept and translated: a list
 * that has been emptied says so rather than collapsing to nothing, which is
 * `component-standards`' empty state one size down. Both words arrive as props
 * because a `useTranslations` in here would be one subscription per chip row
 * for two strings the caller already holds.
 */
function RemovableChips({
  appearance,
  labels,
  removeLabel,
  emptyLine,
  disabled,
}: {
  appearance: Appearance;
  labels: string[];
  removeLabel: string;
  emptyLine: string;
  disabled?: boolean;
}) {
  const [kept, setKept] = React.useState(labels);

  /*
   * Where the keyboard goes when the control it is on stops existing.
   *
   * Found by walking this page with a keyboard and nothing else: pressing a
   * chip's remove control unmounts that control, and the browser drops focus
   * on `<body>` during the commit — six chips into a filter row, the next Tab
   * starts again at the top of the page. `MediaField` and `Pagination` already
   * answer this, and the answer is the list's rather than the control's: it is
   * decided at press time, because by the time an effect runs there is nothing
   * left to read, and applied once the new order has landed, because until
   * then the control it wants does not exist yet.
   *
   * This cell is where a fork looks to see what a chip row is, so it does the
   * thing a chip row has to do.
   */
  const controls = React.useRef(new Map<string, HTMLButtonElement>());
  const rescue = React.useRef<string[] | null>(null);
  const order = kept.join("\n");
  React.useEffect(() => {
    const wanted = rescue.current;
    if (!wanted) return;
    rescue.current = null;
    for (const key of wanted) {
      const target = controls.current.get(key);
      if (target && !target.disabled) {
        target.focus();
        return;
      }
    }
  }, [order]);

  const drop = (one: string) => {
    const index = kept.indexOf(one);
    // Only when the keyboard was actually on it: a pointer that never focused
    // the button — some browsers do not focus on click — must not have focus
    // yanked to wherever the rescue would put it.
    if (document.activeElement === controls.current.get(one)) {
      rescue.current = [kept[index + 1], kept[index - 1]].filter((key) => key !== undefined);
    }
    controls.current.delete(one);
    setKept((rest) => rest.filter((other) => other !== one));
  };

  if (kept.length === 0) {
    return <span className="text-theme-sm text-foreground-subtle">{emptyLine}</span>;
  }

  return (
    <div className={row}>
      {kept.map((one) => (
        <Badge
          key={one}
          {...appearance}
          removeDisabled={disabled}
          // Naming what goes, rather than "Remove" six times in a row — which
          // is what the prop's own description asks a caller to do.
          removeLabel={`${removeLabel} ${one}`}
          removeRef={(node) => {
            if (node) controls.current.set(one, node);
            else controls.current.delete(one);
          }}
          onRemove={() => drop(one)}
        >
          {one}
        </Badge>
      ))}
    </div>
  );
}
