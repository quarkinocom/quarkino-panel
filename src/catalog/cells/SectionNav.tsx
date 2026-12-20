import { SectionNav } from "@/components/ui/section-nav";
import { is, type CatalogRenderer } from "../cell-kit";

/**
 * The links point at sections this cell does not have, so the current one is
 * the first — which is the state a page opens in. `long` is the Persian-length
 * label a section nav wraps rather than truncates.
 */
export const sectionNavCell: CatalogRenderer = ({ state, t }) => (
  <SectionNav
    className="w-full"
    label={t("section-nav-label")}
    sections={[
      {
        id: "catalog-sn-general",
        label: is(state, "long") ? t("long-label") : t("section-general"),
      },
      { id: "catalog-sn-security", label: t("section-security") },
      { id: "catalog-sn-billing", label: t("section-billing") },
    ]}
  />
);
