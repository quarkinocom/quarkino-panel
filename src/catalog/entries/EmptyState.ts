import type { CatalogMeta } from "../types";

export const emptyStateEntry: CatalogMeta = {
  name: "EmptyState",
  importPath: "@/components/ui/empty-state",
  sourcePath: "src/components/ui/empty-state.tsx",
  kind: "primitive",
  summary: "Nothing to show, said in one of the two ways it can be true.",
  whenNotToUse:
    "For a request that failed. An operator who reads “no records” after a 500 goes looking for records that are there — that is ErrorState.",
  keywords: ["empty", "zero", "no results", "nothing here", "placeholder", "first run", "blank"],
  skills: ["ux", "component-standards", "loading-and-feedback", "i18n"],
  related: ["ErrorState", "Section", "Skeleton"],
  variants: {},
  states: ["empty", "zero", "minimal", "long"],
  props: [
    {
      name: "variant",
      type: '"empty" | "zero"',
      default: '"empty"',
      description:
        "“No records yet” is a placeholder; “0 this period” is a measurement. They are different facts and they are drawn differently.",
    },
    {
      name: "action",
      type: "ReactNode",
      required: true,
      description:
        "Required, so an empty state with no way forward does not compile. The constraint is in the type rather than in a review.",
    },
    {
      name: "value",
      type: "ReactNode",
      description:
        "Required on the zero variant and forbidden on the other: a zero that does not show its zero is an empty state wearing the wrong label.",
    },
  ],
  example: `<EmptyState\n  title={t("no-records")}\n  description={t("no-records-body")}\n  action={<Button onClick={onCreate}>{t("create")}</Button>}\n/>`,
};
