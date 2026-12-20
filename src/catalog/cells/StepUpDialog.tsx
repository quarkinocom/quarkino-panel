"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { StepUpDialog, StepUpDialogView, type StepUpProblem } from "@/components/ui/step-up";
import type { StepUpFactor, StepUpReason } from "@/lib/api/react/step-up";
import type { CatalogState } from "@/catalog/types";
import { is, type CatalogRenderer } from "../cell-kit";

const nothing = () => {};

/** Grants after a moment: the live cell, for a reader who presses Confirm. */
const grantShortly = (_proof: unknown, signal: AbortSignal) =>
  new Promise<{ granted: true }>((resolve, reject) => {
    const timer = setTimeout(() => resolve({ granted: true }), 600);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });

function StepUpCell({
  state,
  factor,
  reason,
  t,
}: {
  state: CatalogState;
  factor: StepUpFactor;
  reason: StepUpReason;
  t: (key: string) => string;
}) {
  const [open, setOpen] = React.useState(false);
  const trigger = (
    <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
      {t("step-up-open")}
    </Button>
  );

  // The drawn states without a server: the live dialog only reaches them after
  // a submit, and the catalogue presses nothing inside a surface.
  const problem: StepUpProblem | null = is(state, "invalid")
    ? { kind: "missing" }
    : is(state, "error")
      ? { kind: "refused", message: "", attemptsLeft: 2 }
      : null;

  if (problem) {
    return (
      <>
        {trigger}
        <StepUpDialogView
          open={open}
          reason={reason}
          factor={factor}
          value=""
          onValueChange={nothing}
          pending={false}
          problem={problem}
          // A refusal that came with a wait: the confirm button counts it down.
          wait={problem.kind === "refused" ? 30 : 0}
          onSubmit={(event) => event.preventDefault()}
          onCancel={() => setOpen(false)}
        />
      </>
    );
  }

  return (
    <>
      {trigger}
      <StepUpDialog
        open={open}
        reason={reason}
        factor={factor}
        exchange={grantShortly}
        onDone={() => setOpen(false)}
      />
    </>
  );
}

export const stepUpDialogCell: CatalogRenderer = ({ state, variant, t }) => (
  <StepUpCell
    state={state}
    factor={variant.factor as StepUpFactor}
    reason={variant.reason as StepUpReason}
    t={t}
  />
);
