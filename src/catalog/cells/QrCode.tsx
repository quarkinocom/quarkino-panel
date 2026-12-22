import { QrCode } from "@/components/ui/qr-code";
import { is, type CatalogRenderer } from "../cell-kit";

/** Sample values: a link, the longest that still fits, and one past it. */
const LINK = "https://example.test/r/2";
const LONGEST = `https://example.test/r/${"x".repeat(190)}`;
const TOO_LONG = `${LONGEST}x`;

export const qrCodeCell: CatalogRenderer = ({ state, t }) => (
  <QrCode
    value={is(state, "long") ? LONGEST : is(state, "overflow") ? TOO_LONG : LINK}
    label={t("qr-label")}
    fallback={<p className="text-theme-sm text-foreground-muted max-w-xs">{t("qr-too-long")}</p>}
  />
);
