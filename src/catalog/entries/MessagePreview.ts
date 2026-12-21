import type { CatalogMeta } from "../types";

export const messagePreviewEntry: CatalogMeta = {
  name: "MessagePreview",
  importPath: "@/components/ui/message-preview",
  sourcePath: "src/components/ui/message-preview.tsx",
  kind: "composed",
  summary:
    "What a template will look like where it is read: an email, an SMS or a push notification, drawn from plain text lines.",
  whenNotToUse:
    "Not for rendering rich or HTML content: lines are text, and a template's markup is never interpreted here. Not for the editor the template is written in — Editor owns that, and this sits beside it. And it is not a faithful pixel copy of any one client: it shows the channel's shape and where the words wrap, which is what a person checking a template needs.",
  keywords: [
    "preview",
    "template",
    "email",
    "sms",
    "push notification",
    "message",
    "notification preview",
    "mail",
    "broadcast",
  ],
  skills: ["a11y-rtl", "i18n", "component-standards", "ux"],
  related: ["Editor", "NotificationCentre", "CodeBlock", "Card"],
  variants: { device: ["mail", "sms", "push"] },
  states: ["default", "minimal", "long", "empty"],
  props: [
    {
      name: "device",
      type: '"mail" | "sms" | "push"',
      required: true,
      description: "The channel's frame. The figure is named by it, in the panel's language.",
    },
    {
      name: "lines",
      type: "readonly string[]",
      required: true,
      description:
        "The body, one paragraph per line, plain text. Each takes its own direction from its first strong letter.",
    },
    {
      name: "title",
      type: "string",
      required: false,
      description: "The subject of a mail, the title of a push. An SMS has none.",
    },
    {
      name: "sender",
      type: "string",
      required: false,
      description: "Who it is from, where the channel shows one.",
    },
  ],
  example: `<MessagePreview
  device="push"
  sender={t("brand")}
  title={t("shipped-title")}
  lines={[t("shipped-body")]}
/>`,
};
