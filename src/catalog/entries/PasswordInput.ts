import type { CatalogMeta } from "../types";

export const passwordInputEntry: CatalogMeta = {
  name: "PasswordInput",
  importPath: "@/components/ui/password-input",
  sourcePath: "src/components/ui/password-input.tsx",
  kind: "primitive",
  summary: "A password field with a real reveal control, and the policy readout when there is one.",
  whenNotToUse:
    "Not inside a SchemaForm: neither backend declares a PASSWORD field type, and a password is not a value a metadata-driven admin form edits — this is for a hand-written screen, which is where sign-in, sign-up and change-password live. Not as a gate: the readout counts the rules its caller handed it and says what is still missing, while whether a password is acceptable is decided where it is stored — a green checklist is not permission, on the same terms client RBAC is UX. Not with `uppercase` or `lowercase` in a policy a Persian, Arabic or CJK passphrase has to satisfy: those scripts have no case, so the rule can never be ticked and the field refuses the operator's own language. And not for a secret that is shown rather than typed — an API key an operator copies is a read-only Input beside a CopyButton, which reveals nothing and offers the one action there is.",
  keywords: [
    "password",
    "secret",
    "reveal",
    "show",
    "hide",
    "strength",
    "policy",
    "sign in",
    "credentials",
    "hand-written form",
  ],
  skills: ["component-standards", "security-review", "a11y-rtl", "i18n"],
  related: ["Input", "FormField", "NumberInput", "CopyButton", "Progress"],
  variants: {
    /** With a policy behind it, and without one — which is most of its life. */
    readout: ["none", "policy"],
    /**
     * Masked and revealed, as an axis rather than as something a reader has to
     * click for.
     *
     * The reveal is the whole of this component and it is behind a control —
     * which is the shape at issue, one axis at a time. The
     * catalogue has no *state* for it and should not grow one, but
     * `defaultRevealed` is a real prop and a real grid, so the revealed field
     * is on the page rather than one press away from it.
     */
    reveal: ["masked", "revealed"],
  },
  states: [
    "default",
    "focus-visible",
    "filled",
    "invalid",
    "required",
    "disabled",
    "read-only",
    "overflow",
  ],
  formControl: {},
  props: [
    {
      name: "rules",
      type: "readonly PasswordRule[]",
      description:
        'What the readout counts, in the order it draws them — `{ kind: "length", length }`, `digit`, `lowercase`, `uppercase`, `symbol`. **Absent means no readout at all**, which is the shape `PhoneInput.codes` and `Editor.onUploadImage` already use: which policy a product enforces is a fork\'s decision and the base does not make it.',
    },
    {
      name: "value",
      type: "string",
      description:
        "Controlled, and the readout reads it. An uncontrolled field gets the reveal and no readout, because there is nothing here for it to assess.",
    },
    {
      name: "defaultRevealed",
      type: "boolean",
      default: "false",
      description:
        "Starts revealed. The state is the component's own — a caller holding it would be holding a fact about a glyph.",
    },
    {
      name: "autoComplete",
      type: "string",
      description:
        "No default, deliberately: `current-password` on a sign-in and `new-password` on a sign-up are the difference between a password manager filling the right thing and saving the wrong one, and neither is a safe guess.",
    },
    {
      name: "disabled",
      type: "boolean",
      description:
        "Disables the field and its reveal together — a field nobody can type in is not one somebody should be reading either.",
    },
  ],
  example: `const [password, setPassword] = React.useState("");

<FormField label={t("password")} required>
  <PasswordInput
    value={password}
    onChange={(event) => setPassword(event.target.value)}
    autoComplete="new-password"
    rules={[{ kind: "length", length: 12 }, { kind: "digit" }, { kind: "symbol" }]}
  />
</FormField>`,
};
