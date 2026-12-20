import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { type CatalogRenderer } from "../cell-kit";

function ToastCell({
  variant,
  t,
}: {
  variant: Record<string, string>;
  t: (key: string) => string;
}) {
  const toast = useToast();
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => {
        // The demo's pending toast never resolves, deliberately: the cell is
        // the pending *phase*, and a card that settled mid-measurement would
        // hand the surface gate an outcome toast to record under this
        // heading — indistinguishable from the success combination, which is
        // A defect raised from inside the cell.
        if (variant.variant === "pending") {
          toast.pending({ title: t("saving"), description: t("panel-body") });
        } else {
          // Held open for the same reason, one clock over. An outcome toast
          // leaves after 6s, and the visual suite reads an opened surface
          // once per shot, each read repeated until two agree. On a slow
          // runner that outlasted the toast: pipelines 7754 and 7756 both
          // failed "the info surface recorded no computed styles". The
          // component's own default is untouched; only the specimen waits
          // for whoever is looking at it.
          toast({
            variant: (variant.variant ?? "info") as "info",
            title: t("alert-title"),
            description: t("panel-body"),
            duration: Infinity,
          });
        }
      }}
    >
      {t("open")}
    </Button>
  );
}

export const toastCell: CatalogRenderer = ({ variant, t }) => <ToastCell variant={variant} t={t} />;
