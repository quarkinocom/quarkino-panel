import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { type CatalogRenderer } from "../cell-kit";

export const collapsibleCell: CatalogRenderer = ({ variant, t }) => {
  const appearance = (variant.appearance ?? "bare") as "bare" | "row";

  // `row` is the advanced-options block, the case at issue: a field
  // inside a panel that keeps what was typed when it folds, and a trigger
  // whose words follow the state. `bare` stays the primitive as it was.
  if (appearance === "row") {
    return (
      <Collapsible className="w-full">
        <CollapsibleTrigger
          appearance="row"
          openLabel={t("advanced-hide")}
          className="border-border-strong rounded-control border px-3 py-2"
        >
          {t("advanced-show")}
        </CollapsibleTrigger>
        <CollapsibleContent keepMounted>
          <div className="border-border mt-2 border-t pt-2">
            <FormField label={t("advanced-field")}>
              <Input type="url" />
            </FormField>
          </div>
        </CollapsibleContent>
      </Collapsible>
    );
  }

  return (
    <Collapsible className="w-full">
      <CollapsibleTrigger
        appearance={appearance}
        className="border-border-strong text-theme-sm text-foreground-muted rounded-control border px-3 py-2"
      >
        {t("open")}
      </CollapsibleTrigger>
      <CollapsibleContent>
        {/* The rule between header and panel goes *here*, not on the trigger:
            a border on the panel is on screen exactly while the panel is, and
            costs no state. Two of this entry's source blocks bought the same
            picture with an `isOpen &&` on the header instead. */}
        <p className="border-border text-theme-sm text-foreground-muted mt-2 border-t pt-2">
          {t("panel-body")}
        </p>
      </CollapsibleContent>
    </Collapsible>
  );
};
