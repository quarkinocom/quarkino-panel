import { Copy, PencilLine, Trash2 } from "lucide-react";
import * as React from "react";

import { samplePerson } from "@/catalog/fixtures";
import type { CatalogState } from "@/catalog/types";
import { ActionSheet } from "@/components/ui/action-sheet";
import { Button } from "@/components/ui/button";
import { is, type CatalogRenderer } from "../cell-kit";

function ActionSheetCell({ state, t }: { state: CatalogState; t: (key: string) => string }) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button variant="outline" size="sm" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {t("edit")}
      </Button>
      <ActionSheet
        open={open}
        onOpenChange={setOpen}
        title={samplePerson.name}
        onSelect={() => {}}
        items={[
          {
            id: "edit",
            label: is(state, "long") ? t("action-long") : t("edit"),
            icon: <PencilLine className="size-4" />,
          },
          { id: "duplicate", label: t("duplicate"), icon: <Copy className="size-4" /> },
          { id: "delete", label: t("delete"), icon: <Trash2 className="size-4" />, tone: "danger" },
        ]}
      />
    </>
  );
}

export const actionSheetCell: CatalogRenderer = ({ state, t }) => (
  <ActionSheetCell state={state} t={t} />
);
