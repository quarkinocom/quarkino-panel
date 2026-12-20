import { Alert } from "@/components/ui/alert";
import { type CatalogRenderer } from "../cell-kit";

export const alertCell: CatalogRenderer = ({ variant, t }) => (
  <Alert
    variant={(variant.variant ?? "info") as "info"}
    title={t("alert-title")}
    message={t("panel-body")}
    link={{ href: "#", text: t("learn-more") }}
    // The remedy sits beside the link rather than instead of it, because that
    // is the row a caller with both actually gets — and the pair is what shows
    // whether they wrap when the words are Persian.
    action={
      variant.affordance === "action" ? { label: t("panel-action"), onSelect: () => {} } : undefined
    }
  />
);
