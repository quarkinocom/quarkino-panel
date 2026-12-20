import { CheckIcon } from "lucide-react";
import * as React from "react";
import type { CatalogState } from "@/catalog/types";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter, ModalHeader, ModalMedallion } from "@/components/ui/modal";
import { is, type CatalogRenderer } from "../cell-kit";

/**
 * The six tones, drawn together rather than as a sixfold axis on the matrix.
 *
 * A dialog cell renders a *trigger*; only one dialog can be open at a time, so
 * putting `tone` on the variant axis would have meant six more grids of buttons
 * and no way to compare the tones without opening twelve of them. In the body
 * they sit side by side, which is the only arrangement that shows whether the
 * table is right.
 */
const TONES = ["neutral", "primary", "info", "success", "warning", "danger"] as const;

function ModalCell({
  state,
  variant,
  t,
}: {
  state: CatalogState;
  variant: Record<string, string>;
  t: (key: string) => string;
}) {
  const [open, setOpen] = React.useState(false);
  const size = (variant.size ?? "md") as "sm" | "md" | "lg" | "xl";
  const sections = variant.layout === "sections";
  const minimal = is(state, "minimal");
  const long = is(state, "long");

  const trigger = (
    <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
      {t("open")}
    </Button>
  );

  if (!sections) {
    return (
      <>
        {trigger}
        {/* No header here, so the dialog names itself — and this is precisely
            the case `ariaLabel` is for. */}
        <Modal
          isOpen={open}
          onClose={() => setOpen(false)}
          size={size}
          ariaLabel={t("panel-title")}
          className="p-6"
        >
          <p className="text-theme-sm text-foreground-muted">
            {/* Long enough to exceed a viewport, which is the whole point of the
                state: at twenty repeats this rendered a 188px dialog and could
                not have caught a dialog that loses its own top. */}
            {long ? t("panel-body").repeat(160) : t("panel-body")}
          </p>
        </Modal>
      </>
    );
  }

  return (
    <>
      {trigger}
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        layout="sections"
        size={size}
        // The centred treatments in the sources dismiss through the footer and
        // carry no floating close button; `minimal` keeps it, because a dialog
        // with no footer needs a visible way out.
        showCloseButton={minimal}
      >
        <ModalHeader
          align={minimal ? "start" : "center"}
          medallion={
            minimal ? undefined : (
              <ModalMedallion tone="success">
                <CheckIcon />
              </ModalMedallion>
            )
          }
          title={t("panel-title")}
          description={minimal ? undefined : t("panel-description")}
        />
        <ModalBody scroll={long}>
          <p className="text-theme-sm text-foreground-muted">
            {long ? t("panel-body").repeat(160) : t("panel-body")}
          </p>
          {!minimal && (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {TONES.map((tone) => (
                <ModalMedallion key={tone} tone={tone}>
                  <CheckIcon />
                </ModalMedallion>
              ))}
            </div>
          )}
        </ModalBody>
        {!minimal && (
          <ModalFooter layout="fill">
            <Button variant="outline" onClick={() => setOpen(false)}>
              {t("close")}
            </Button>
            <Button onClick={() => setOpen(false)}>{t("panel-action")}</Button>
          </ModalFooter>
        )}
      </Modal>
    </>
  );
}

export const modalCell: CatalogRenderer = ({ state, variant, t }) => (
  <ModalCell state={state} variant={variant} t={t} />
);
