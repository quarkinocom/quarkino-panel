import { ChevronDown, Copy, PencilLine, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ButtonGroup, ButtonGroupSeparator, ButtonGroupText } from "@/components/ui/button-group";
import type { ButtonGroupOrientation } from "@/components/ui/button-group-join";
import { is, type CatalogRenderer } from "../cell-kit";

const glyph = "size-4";

export const buttonGroupCell: CatalogRenderer = ({ state, variant, t }) => {
  const orientation = (variant.orientation ?? "horizontal") as ButtonGroupOrientation;
  const size = (variant.size ?? "md") as "sm" | "md";
  const group = { label: t("actions"), orientation, size };

  // One segment, and worth a cell of its own: it is both the first child and
  // the last, so it takes the union of their corners and comes out rounded all
  // round with no rule knowing it is alone. Block 91 computed that by hand.
  if (is(state, "minimal")) {
    return (
      <ButtonGroup {...group}>
        <Button variant="outline" startIcon={<PencilLine className={glyph} />}>
          {t("edit")}
        </Button>
      </ButtonGroup>
    );
  }

  // The segment holding content nobody controls the length of, given more of it
  // than fits. It truncates; the buttons beside it keep their size.
  if (is(state, "overflow")) {
    return (
      <ButtonGroup {...group}>
        <Button variant="outline" aria-label={t("edit")}>
          <PencilLine className={glyph} />
        </Button>
        <ButtonGroupText>{t("long-label")}</ButtonGroupText>
        <Button variant="outline" aria-label={t("delete")}>
          <Trash2 className={glyph} />
        </Button>
      </ButtonGroup>
    );
  }

  // Five segments of three different kinds, which is the thing neither
  // ToggleGroup nor Toolbar can hold: controls, and a run of text that is not
  // one.
  if (is(state, "long")) {
    return (
      <ButtonGroup {...group}>
        <Button variant="outline" aria-label={t("edit")}>
          <PencilLine className={glyph} />
        </Button>
        <Button variant="outline" aria-label={t("copy")}>
          <Copy className={glyph} />
        </Button>
        <Button variant="outline" aria-label={t("delete")}>
          <Trash2 className={glyph} />
        </Button>
        <ButtonGroupText>{t("active")}</ButtonGroupText>
        <Button variant="outline" aria-label={t("more")}>
          <ChevronDown className={glyph} />
        </Button>
      </ButtonGroup>
    );
  }

  /**
   * The split button, and it is the default deliberately.
   *
   * It is the shape the source blocks reach for most — a default action beside
   * the menu of its alternates — and the only arrangement in which the
   * separator is visible at all: between two segments of the same fill there is
   * no shared edge for it to strengthen, which is exactly the gap it exists to
   * fill. Drawing it between two outline buttons instead would have put a line
   * on top of a line and taught a reader nothing.
   */
  return (
    <ButtonGroup {...group}>
      <Button startIcon={<PencilLine className={glyph} />}>{t("edit")}</Button>
      <ButtonGroupSeparator />
      <Button aria-label={t("more")} disabled={is(state, "disabled")}>
        <ChevronDown className={glyph} />
      </Button>
    </ButtonGroup>
  );
};
