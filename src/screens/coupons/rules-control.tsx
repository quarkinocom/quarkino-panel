import * as React from "react";

import { registerField } from "@/lib/forms/registry";

import { modelOf, problemsOf, type RulesModel } from "./rules";

/** The registry's name for a coupon's rules. */
export const COUPON_RULES = "COUPON_RULES";

// The builder is drawn only on a coupon's form, so the list and the record pages
// do not carry it: it is fetched when the form asks for it.
const RulesField = React.lazy(() =>
  import("./rules-field").then(({ RulesField }) => ({ default: RulesField })),
);

registerField<RulesModel>(
  COUPON_RULES,
  {
    control: (props) => (
      <React.Suspense fallback={null}>
        <RulesField {...props} />
      </React.Suspense>
    ),
    empty: () => modelOf([]),
    parse: (raw) => modelOf(raw),
    isEmpty: () => false,
    // The plain words are said beside each part; this only holds the form back.
    // A promotion's draft is saved half written: it is checked when it is published.
    validate: (value, field) =>
      field.config?.locked === true ||
      field.config?.draft === true ||
      problemsOf(modelOf(value)).length === 0
        ? null
        : { key: "fix-marked" },
  },
  // A reload while developing runs this module again.
  { replace: true },
);
