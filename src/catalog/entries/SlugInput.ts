import type { CatalogMeta } from "../types";

export const slugInputEntry: CatalogMeta = {
  name: "SlugInput",
  importPath: "@/components/ui/slug-input",
  sourcePath: "src/components/ui/slug-input.tsx",
  kind: "primitive",
  summary: "The last segment of an address, after a prefix that cannot be edited.",
  whenNotToUse:
    "A whole URL is a URL field, which accepts any scheme and path. A value that is not an address segment (a code, a key) is an Input or a MaskedInput. The slug is Latin by design: letters of another script are dropped as they are typed, so a product that wants Persian slugs registers its own control. It only shapes what is typed; whether the slug is free is the server's answer.",
  keywords: ["slug", "url", "address", "permalink", "path", "prefix", "segment", "handle"],
  skills: ["schema-forms", "component-standards", "a11y-rtl"],
  related: ["Input", "MaskedInput", "UrlField", "FormField"],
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
      name: "prefix",
      type: "string",
      required: true,
      description:
        "The fixed part of the address, such as `/blog/`. Drawn inside the box and read as part of the field's description. The group is left to right in both languages.",
    },
    {
      name: "value / onChange",
      type: "string / (value: string) => void",
      required: true,
      description:
        "The slug without the prefix. Typing is made into the nearest slug: lower case, spaces to hyphens, Latin letters and digits only. A trailing hyphen is trimmed on blur.",
    },
  ],
  example: `<FormField label={t("address")}>\n  <SlugInput prefix="/blog/" value={slug} onChange={setSlug} />\n</FormField>`,
};
