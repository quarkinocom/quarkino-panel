"use client";
import * as React from "react";

import { registerField, type FieldControlProps } from "@/lib/forms/registry";

import { ruleListOf, rulesAreValid, rulesOf, strings, type RuleList } from "./rules";
import { asSettings, SETTINGS, validateSettings, type Setting } from "./settings";

/** The registry's names for a method's rules and a zone's provinces. */
export const RULES = "SHIPPING_RULES";
export const REGIONS = "SHIPPING_REGIONS";
export { SETTINGS };

/*
 * The controls are drawn only on a method's, a zone's or a carrier's form, so
 * the pages that only read do not carry them, and each form carries only its
 * own: they are fetched when the form draws them. What a value is, and what is
 * wrong with it, stays here, since a form is checked without its control.
 */
const Rules = React.lazy(() =>
  import("./rules-field").then(({ RulesField }) => ({ default: RulesField })),
);
const Regions = React.lazy(() =>
  import("./rules-field").then(({ RegionsField }) => ({ default: RegionsField })),
);
const Settings = React.lazy(() =>
  import("./settings-field").then(({ SettingsField }) => ({ default: SettingsField })),
);

function later<T>(Control: React.ComponentType<FieldControlProps<T>>) {
  return function Later(props: FieldControlProps<T>) {
    return (
      <React.Suspense fallback={null}>
        <Control {...props} />
      </React.Suspense>
    );
  };
}

registerField<RuleList>(
  RULES,
  {
    control: later(Rules),
    empty: () => ({ rules: [] }),
    parse: ruleListOf,
    isEmpty: (value) => rulesOf(value).length === 0,
    // Rules nobody changed are sent back as they came; the ones changed are
    // checked against the types they were edited with.
    validate: (value) => {
      const { rules, types } = ruleListOf(value);
      return !types || rulesAreValid(rules, types) ? null : { key: "rows-invalid" };
    },
  },
  // A reload while developing runs this module again.
  { replace: true },
);

registerField<string[]>(
  REGIONS,
  {
    control: later(Regions),
    empty: () => [],
    parse: strings,
    isEmpty: (value) => strings(value).length === 0,
  },
  { replace: true },
);

registerField<Setting[]>(
  SETTINGS,
  {
    control: later(Settings),
    empty: () => [],
    parse: asSettings,
    isEmpty: (value) => asSettings(value).length === 0,
    validate: validateSettings,
  },
  { replace: true },
);
