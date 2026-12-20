"use client";

import {
  CATALOG_NOW,
  sampleLongVerdictReason,
  sampleVerdictDetail,
  sampleVerdictReason,
} from "@/catalog/fixtures";
import { VerdictAction, VerdictView, type VerdictResult } from "@/components/ui/verdict-action";
import { ClockProvider } from "@/hooks/useNow";
import { is, type CatalogRenderer } from "../cell-kit";

const nothing = () => {};
/** Three minutes before the catalogue's own clock, so the reading is the same on every run. */
const CHECKED_AT = CATALOG_NOW - 3 * 60 * 1000;

export const verdictActionCell: CatalogRenderer = ({ state, t }) => {
  const label = t("verdict-run");
  // The answered states without a server: the live control reaches them only
  // after a press, and the catalogue presses nothing that is not a surface.
  const result: VerdictResult | null = is(state, "confirmed")
    ? { kind: "passed", detail: sampleVerdictDetail, at: CHECKED_AT }
    : is(state, "error")
      ? { kind: "failed", reason: sampleVerdictReason, at: CHECKED_AT }
      : is(state, "long")
        ? { kind: "failed", reason: sampleLongVerdictReason, at: CHECKED_AT }
        : null;

  if (is(state, "loading") || result) {
    return (
      <ClockProvider now={CATALOG_NOW}>
        <VerdictView
          label={label}
          // Checking again keeps the last answer on screen until the new one lands.
          running={is(state, "loading")}
          result={is(state, "loading") ? { kind: "passed", at: CHECKED_AT } : result}
          onRun={nothing}
        />
      </ClockProvider>
    );
  }
  // Live: pressing it passes after a moment.
  return (
    <VerdictAction
      label={label}
      run={() =>
        new Promise((resolve) =>
          setTimeout(() => resolve({ ok: true, detail: sampleVerdictDetail }), 400),
        )
      }
    />
  );
};
