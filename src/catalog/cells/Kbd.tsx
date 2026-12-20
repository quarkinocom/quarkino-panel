import { Kbd } from "@/components/ui/kbd";
import { is, type CatalogRenderer } from "../cell-kit";

export const kbdCell: CatalogRenderer = ({ state, variant }) => (
  <Kbd size={(variant.size ?? "md") as "md"}>
    {is(state, "long") ? "Ctrl+Shift+Alt+S" : "Ctrl+B"}
  </Kbd>
);
