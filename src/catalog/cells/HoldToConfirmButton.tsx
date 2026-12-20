import * as React from "react";

import { HoldToConfirmButton } from "@/components/ui/hold-to-confirm-button";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/**
 * The cell wires `onConfirm` to a confirmation of its own, and that is not
 * decoration.
 *
 * The component runs no confirmation timer — what follows a destructive action
 * is a screen's decision — so a cell that left `onConfirm` empty would let a
 * reader hold the button all the way through and watch **nothing happen**.
 * They would reasonably conclude it was broken. That is exactly this
 * gap one level down: a state that does not demonstrate itself.
 *
 * Local to this cell rather than in `cell-kit`, because nothing else needs it.
 */
function HoldToConfirmDemo({ state, variant, t }: RenderArgs) {
  const [justConfirmed, setJustConfirmed] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  return (
    <HoldToConfirmButton
      variant={(variant.variant ?? "danger") as "danger"}
      size={(variant.size ?? "md") as "md"}
      disabled={is(state, "disabled")}
      loading={is(state, "loading")}
      confirmed={is(state, "confirmed") || justConfirmed}
      confirmedLabel={t("deleted")}
      holdingLabel={t("holding")}
      onConfirm={() => {
        setJustConfirmed(true);
        if (timer.current !== null) clearTimeout(timer.current);
        timer.current = setTimeout(() => setJustConfirmed(false), 1500);
      }}
    >
      {t("delete")}
    </HoldToConfirmButton>
  );
}

export const holdToConfirmButtonCell: CatalogRenderer = (args) => <HoldToConfirmDemo {...args} />;
