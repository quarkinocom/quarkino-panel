import type { CatalogMeta } from "../types";

export const maskedInputEntry: CatalogMeta = {
  name: "MaskedInput",
  importPath: "@/components/ui/masked-input",
  sourcePath: "src/components/ui/masked-input.tsx",
  kind: "primitive",
  summary: "A field whose value is drawn through a fixed template as it is typed.",
  whenNotToUse:
    'It is a presentation, not a validator: a template says what shape a value has and nothing about whether it is a real one, so a checksum, a length rule that varies by issuer and an existence check all still belong to the form. Not where the shape depends on what has already been typed — a national number whose grouping follows its dialling code, an amount whose grouping follows the reader\'s locale — because one template cannot express two shapes; a phone number is PhoneField, which assembles the value from a known code and known digits rather than parsing it back out of free text, and a quantity is NumberField, which formats through Intl. Not a date: DateField and DatePicker carry a calendar system, a locale and a stored ISO day, none of which is expressible as "##/##/####". Not for free text that merely wants a hint — that is an Input with a placeholder, and a template that refuses characters is a cage rather than a suggestion. And it is controlled, with no name on anything: a native form submission would carry the drawn value, which is the one thing this component exists to keep out of storage, so read it through onValueChange and keep it in state.',
  keywords: [
    "input mask",
    "format as you type",
    "separators inserted automatically",
    "template",
    "grouped digits",
    "serial number",
    "card number",
    "MAC address",
    "hex pairs",
    "a value with a fixed shape",
    "mask",
    "format",
  ],
  skills: ["component-standards", "schema-forms", "a11y-rtl", "i18n", "design-system"],
  related: ["Input", "PhoneField", "NumberField", "DateField", "FormField"],
  variants: {},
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
      name: "mask",
      type: "string",
      required: true,
      description:
        "The template. `#` is one digit, `X` one hexadecimal digit (stored and drawn upper-case), `A` one letter in any script, `*` either; every other character is a literal the operator never types and the value never carries. `#### #### #### ####` is sixteen digits in fours; `XX:XX:XX:XX:XX:XX` is six colon-separated hex pairs. Its slot count is the field's capacity, so there is no maxLength to disagree with it.",
    },
    {
      name: "value",
      type: "string",
      description:
        "The value **without** the template's literals — `1234` rather than `12 34`. Cleaned through the template on the way in, so lower-case hex, a value that still has its separators, and anything longer than the template holds all arrive as what typing them would have produced.",
    },
    {
      name: "defaultValue",
      type: "string",
      default: '""',
      description: "The same thing for the uncontrolled case.",
    },
    {
      name: "onValueChange",
      type: "(value: string) => void",
      description:
        "Called with the value, still without the literals. The only way out: there is deliberately no `onChange`, because `event.target.value` is the drawn string and a component whose point is that the two differ must not hand you a handler that reads the wrong one.",
    },
    {
      name: "start / end",
      type: "InputAdornment",
      description:
        "Input's adornments, passed through: `{ icon }` is a glyph and `aria-hidden`, `{ text }` is a unit announced through `aria-describedby`, `{ action }` is a control of its own. They sit inside the box, in the control's own direction.",
    },
    {
      name: "dir",
      type: '"ltr" | "rtl"',
      default: '"ltr"',
      description:
        "The control is an LTR island by default, because a drawn value is positional and the bidi algorithm reorders mixed digit-and-letter runs inside a right-to-left paragraph — `00:1B:44` can lay out with its groups reversed. Set it to rtl for a template whose slots hold Persian letters and the whole control mirrors, glyph included.",
    },
    {
      name: "inputMode",
      type: "string",
      default: "derived from the mask",
      description:
        "`numeric` when every slot is a digit, `text` otherwise — so a hex or letter template never gets a keypad that cannot type half of it. Overridable.",
    },
    {
      name: "placeholder",
      type: "string",
      default: "derived from the mask",
      description:
        "The template with its digit and hex slots as `0` and its letter slots as `A`. Derived rather than written beside the mask, because the two could only ever disagree.",
    },
    {
      name: "readOnly",
      type: "boolean",
      description:
        "The platform's own `readonly` — schema-forms' first shape. Focusable, selectable, copyable, not editable, and deliberately not faded: fading is what disabled looks like, and it costs the tab stop a value somebody is meant to read still needs.",
    },
  ],
  example: `const [serial, setSerial] = React.useState("");

<FormField label={t("serial")}>
  <MaskedInput
    mask="#### #### #### ####"
    start={{ icon: <Hash className="h-4 w-4" /> }}
    value={serial}
    onValueChange={setSerial}
  />
</FormField>`,
};
