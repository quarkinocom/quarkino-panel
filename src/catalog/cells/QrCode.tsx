import { QrCode } from "@/components/ui/qr-code";
import { is, type CatalogRenderer } from "../cell-kit";

/**
 * Sample values: a link, and one a byte past the longest a code holds. The
 * longest that fits is drawn at the same size as a short one, only denser, so
 * it is not a state of its own.
 */
const LINK = "https://example.test/r/2";
const TOO_LONG = `https://example.test/r/${"x".repeat(191)}`;

export const qrCodeCell: CatalogRenderer = ({ state, t }) => (
  <QrCode
    value={is(state, "overflow") ? TOO_LONG : LINK}
    label={t("qr-label")}
    fallback={<p className="text-theme-sm text-foreground-muted max-w-xs">{t("qr-too-long")}</p>}
  />
);
