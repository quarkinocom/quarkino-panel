import type { CatalogMeta } from "../types";

export const oneTimeCodeInputEntry: CatalogMeta = {
  name: "OneTimeCodeInput",
  importPath: "@/components/ui/one-time-code-input",
  sourcePath: "src/components/ui/one-time-code-input.tsx",
  kind: "primitive",
  summary: "A short code, one character per box, that is still one field underneath.",
  whenNotToUse:
    "Not for a value that gets stored. A code here is read off a message, used within a minute and thrown away — anything with a shape that lives on a record is a MaskedInput, which draws its own separators and stores the value without them. Not for a password or a passphrase: that is PasswordInput, which has the reveal, and a boxed control announces its length to the room. Not for a case-sensitive secret, because `alphanumeric` upper-cases on the way in — a boxed code is read off a screen or a card, where nobody reliably reproduces case, so `abc123` and `ABC123` are the same code to this control. Not for a code with a checksum, an expiry or a retry count: it does not validate, it keeps the shape, and whether the code is the right one is the server's answer. And not as six inputs by another route — the boxes are drawn and `aria-hidden`, the field is a single input, and a caller that wants each character separately has misread what this is.",
  keywords: [
    "otp",
    "one-time code",
    "verification code",
    "two-factor",
    "2fa",
    "mfa",
    "sms code",
    "authenticator",
    "confirmation code",
    "backup code",
    "pin",
    "boxes",
    "slots",
    "autofill",
  ],
  skills: ["component-standards", "a11y-rtl", "i18n", "security-review", "schema-forms"],
  related: ["MaskedInput", "PasswordInput", "Input", "NumberInput", "FormField"],
  variants: {
    /**
     * What a character may be, and the cell reads it three ways — the filter,
     * the keyboard and the fixture. It is the axis that decides whether a
     * Persian keypad can type into the field at all, which is the one thing
     * `input-otp`'s own `^\d+$` gets wrong.
     *
     * `alphanumeric` is listed **last**, on `NumberInput`'s reasoning: the
     * screenshot half of the visual suite shoots the last section holding
     * figures, and the letters-and-digits grid is the one where a glyph that
     * does not fit its box would show.
     */
    mode: ["digits", "alphanumeric"],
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
      name: "value",
      type: "string",
      required: true,
      description:
        "The code so far, never longer than `length` and always cleaned through `mode`. Controlled, with no `name` on anything: a one-time code is submitted from state, not by a native form post.",
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      required: true,
      description:
        "Called with the code the field now holds. A refused character does not call it — Persian and Arabic-Indic digits are converted rather than refused, which is what `input-otp`'s own `^\\d+$` pattern would not do.",
    },
    {
      name: "length",
      type: "number",
      default: "6",
      description:
        "How many characters, and therefore how many boxes. The row shares itself out between them and wraps rather than scrolling: the invisible input is `inset: 0` inside the group, so a scrolled row would leave its own boxes uncovered.",
    },
    {
      name: "mode",
      type: '"digits" | "alphanumeric"',
      default: '"digits"',
      description:
        "What a character may be. Decides the filter, the paste rule and the keyboard a phone offers — `numeric` for digits, `text` otherwise, because a keypad cannot type half an alphanumeric code. `alphanumeric` upper-cases on the way in.",
    },
    {
      name: "onComplete",
      type: "(value: string) => void",
      description:
        "Called once the last character lands, however it arrived — typed, pasted or autofilled. The one thing an OTP field is for that a plain field is not: the form can submit itself rather than asking for a press after the last digit.",
    },
    {
      name: "invalid",
      type: "boolean",
      description:
        "Visual state only. The announced state comes from `FormField`, which is where the message and the association arrive together.",
    },
    {
      name: "disabled",
      type: "boolean",
      description:
        "The form's claim. The boxes fade from a conditional class rather than a `disabled:` variant — they are `<div>`s, and `:disabled` matches form elements, so the variant would emit CSS that can never apply.",
    },
    {
      name: "readOnly",
      type: "boolean",
      description:
        "Takes the platform's own `readonly`, paints `FormField`'s read-only surface on every box and drops the caret: the value stays selectable and copyable, and nothing is going to be typed into it. Falls back to `FormField`'s `readOnly` when unset.",
    },
    {
      name: "autoFocus",
      type: "boolean",
      description:
        "For the one screen where the code is the only thing on it. Anywhere else it takes focus off something the operator was reading.",
    },
  ],
  example: `const [code, setCode] = React.useState("");

<FormField label={t("verification-code")} error={wrong ? t("code-wrong") : undefined}>
  <OneTimeCodeInput value={code} onChange={setCode} onComplete={submit} />
</FormField>`,
};
