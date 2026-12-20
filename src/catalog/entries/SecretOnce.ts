import type { CatalogMeta } from "../types";

export const secretOnceEntry: CatalogMeta = {
  name: "SecretOnce",
  importPath: "@/components/ui/secret-once",
  sourcePath: "src/components/ui/secret-once.tsx",
  kind: "primitive",
  summary:
    "A secret the server shows exactly once, in a dialog that Escape and a click outside cannot close. The only way out is saying it was stored.",
  whenNotToUse:
    "Only for a value that exists nowhere after this dialog, such as a new API token or a bucket key. Anything the operator could fetch again belongs in an ordinary dialog or in SecretReveal, because a dialog that will not let go is a trap wherever a person could simply come back. Not CopyableValue, which carries its whole value in a `title`.",
  keywords: [
    "secret",
    "api token",
    "shown once",
    "one time",
    "copy key",
    "new credential",
    "acknowledge",
    "token",
    "credential",
  ],
  skills: ["security-review", "ux", "component-standards", "a11y-rtl"],
  related: ["Modal", "CopyButton", "SecretReveal", "SecretField"],
  variants: {},
  states: ["default", "long"],
  overlay: {
    open: "click",
    states: ["long"],
  },
  props: [
    {
      name: "secret",
      type: "string | null",
      description: "The value. The dialog is open while this is not `null`.",
    },
    {
      name: "title",
      type: "string",
      description: 'What was made, such as "API token created", as the dialog\'s heading.',
    },
    {
      name: "onDone",
      type: "() => void",
      description:
        "Called once the operator has ticked that they stored it and pressed Done. The caller drops the secret here.",
    },
  ],
  example: `<SecretOnce secret={created?.token ?? null} title="API token created" onDone={() => setCreated(null)} />`,
};
