import { MessagePreview, type MessageDevice } from "@/components/ui/message-preview";

import { is, type CatalogRenderer } from "../cell-kit";

export const messagePreviewCell: CatalogRenderer = ({ state, variant, t }) => {
  const device: MessageDevice =
    variant.device === "sms" ? "sms" : variant.device === "push" ? "push" : "mail";

  // An empty template is a preview of nothing: the frame, with its body
  // blank, which is what the author sees before writing a line.
  const lines = is(state, "empty")
    ? []
    : is(state, "minimal")
      ? [t("mp-line-1")]
      : is(state, "long")
        ? [t("mp-line-1"), t("mp-line-long"), t("mp-line-2")]
        : [t("mp-line-1"), t("mp-line-2")];

  return (
    <MessagePreview
      device={device}
      sender={t("mp-sender")}
      // An SMS has no subject; the others do.
      title={device === "sms" ? undefined : t("mp-title")}
      lines={lines}
    />
  );
};
