import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { is, type CatalogRenderer } from "../cell-kit";

export const accordionCell: CatalogRenderer = ({ state, variant, t }) => (
  <Accordion
    type={(variant.type ?? "single") as "single"}
    appearance={(variant.appearance ?? "flush") as "flush"}
    collapsible
    defaultValue={variant.type === "multiple" ? (["a"] as never) : ("a" as never)}
    className="w-full"
  >
    {["a", "b"].map((value) => (
      <AccordionItem key={value} value={value} disabled={is(state, "disabled")}>
        <AccordionTrigger marker={(variant.marker ?? "chevron") as "chevron"}>
          {t("overview")}
        </AccordionTrigger>
        <AccordionContent>
          {is(state, "long") ? t("panel-body").repeat(8) : t("panel-body")}
        </AccordionContent>
      </AccordionItem>
    ))}
  </Accordion>
);
