import type { CatalogMeta } from "../types";

export const avatarEntry: CatalogMeta = {
  name: "Avatar",
  importPath: "@/components/ui/avatar",
  sourcePath: "src/components/ui/avatar.tsx",
  kind: "primitive",
  summary: "A person's image, with initials when there is none.",
  whenNotToUse:
    "For a product or a file, an icon says more than a circle. This is for people. Beside the person's written name — a table cell, a chip, a list row — it is decorative, or the name is announced twice: RecordIdentity does that for you, and anywhere else pass `decorative`.",
  keywords: ["profile", "picture", "user", "initials", "person"],
  skills: ["design-system", "a11y-rtl"],
  related: ["Badge"],
  variants: {
    size: ["xsmall", "small", "medium", "large", "xlarge", "xxlarge"],
    status: ["online", "offline", "busy", "none"],
  },
  states: ["default", "empty"],
  props: [
    {
      name: "name",
      type: "string",
      required: true,
      description:
        "The person. Doing two jobs: the image's alternative text, and the initials drawn when there is no image.",
    },
    {
      name: "src",
      type: "string | null",
      description:
        "Absent, empty, null or broken all mean the same thing — draw the initials. A person with no photo is the normal case, not a failure.",
    },
    {
      name: "status",
      type: '"online" | "offline" | "busy" | "none"',
      default: '"none"',
      description: "A presence dot.",
    },
    {
      name: "statusLabel",
      type: "string",
      description:
        "Required whenever status is not none — a green dot with no name is encoding by colour alone, so omitting it is a type error rather than a review comment.",
    },
    {
      name: "decorative",
      type: "boolean",
      description:
        'The name is written beside this avatar, so it says nothing about who it is: the image takes alt="" and the initials are hidden. The presence dot still speaks — the one thing the avatar says that the name does not, and why this is a prop rather than an aria-hidden wrapper. On by default inside RecordIdentity; decorative={false} turns it off there.',
    },
  ],
  example: `<Avatar name="Ada Lovelace" src={user.avatar} status="online" statusLabel={t("online")} />`,
};
