import { SaveBar } from "@/components/ui/save-bar";
import { is, type CatalogRenderer } from "../cell-kit";

export const saveBarCell: CatalogRenderer = ({ state, t }) => (
  // The bar bleeds to the edges of the page's own padding, so the cell has it.
  <form className="px-4 md:px-6" onSubmit={(event) => event.preventDefault()}>
    <SaveBar
      submitLabel={t("save")}
      onCancel={() => {}}
      saving={is(state, "loading")}
      disabled={is(state, "disabled")}
      dirty={!is(state, "disabled")}
      conflict={is(state, "error") ? { onReload: () => {} } : undefined}
    />
  </form>
);
