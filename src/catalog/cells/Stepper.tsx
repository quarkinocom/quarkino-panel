import * as React from "react";

import { sampleStages } from "@/catalog/fixtures";
import type { CatalogState } from "@/catalog/types";
import { Stepper, type StepperReach, type StepperTreatment } from "@/components/ui/stepper";
import { is, nth, type CatalogRenderer } from "../cell-kit";

/**
 * The axis that matters here is how many steps there are and what has gone
 * wrong with them; the treatments and the reach modes are the declared
 * variants, and both are read below rather than drawn identically under four
 * headings, which is what `checkVariantsRendered` exists to prevent.
 *
 * The cell opens on the **second** step deliberately. Opening on the first
 * would leave every treatment with nothing completed behind it, so the tick,
 * the filled connector and the disabled Back button — three quarters of what
 * this component draws — would appear in no cell of the matrix.
 */
function StepperCell({
  state,
  treatment,
  reach,
  t,
}: {
  state: CatalogState;
  treatment: StepperTreatment;
  reach: StepperReach;
  t: (key: string) => string;
}) {
  const steps = React.useMemo(() => {
    if (is(state, "minimal")) return sampleStages.slice(0, 2);
    if (is(state, "long")) {
      return [...sampleStages, ...sampleStages.slice(0, 2)].map((step, index) => ({
        id: `${step.id}-${index}`,
        label: `${step.label} ${t("long-label")}`,
        description: t("long-body"),
      }));
    }
    return sampleStages.map((step) => ({
      ...step,
      // The third step is what the operator has to come back to. `current` is
      // the second, so the matrix shows a step behind, the step you are on, a
      // step with something wrong in it, and one nobody has reached.
      invalid: is(state, "invalid") && step.id === "review",
    }));
  }, [state, t]);

  const [current, setCurrent] = React.useState(nth(steps, 1).id);

  return (
    <Stepper
      label={t("stepper-label")}
      treatment={treatment}
      reach={reach}
      busy={is(state, "disabled")}
      steps={steps}
      current={current}
      onCurrentChange={setCurrent}
      className="w-full"
    >
      <p className="text-theme-sm text-foreground-muted">{t("stepper-panel")}</p>
    </Stepper>
  );
}

export const stepperCell: CatalogRenderer = ({ state, variant, t }) => (
  <StepperCell
    state={state}
    treatment={(variant.treatment ?? "rail") as StepperTreatment}
    reach={(variant.reach ?? "visited") as StepperReach}
    t={t}
  />
);
