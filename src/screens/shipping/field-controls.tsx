"use client";

import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/skeleton";
import { registerField } from "@/lib/forms/registry";

import { pricesAreValid, pricesOf, type Price } from "./prices";
import { ruleListOf, rulesAreValid, rulesOf, strings, type RuleList } from "./rules";
import { asSettings, validateSettings, type Setting } from "./settings";

/** The registry's names for the screen's own controls. */
export const RULES = "SHIPPING_RULES";
export const PRICES = "SHIPPING_PRICES";
export const REGIONS = "SHIPPING_REGIONS";
export const SETTINGS = "SHIPPING_SETTINGS";

/** A control's height, until the control arrives. */
function ControlPlaceholder() {
  return <Skeleton className="rounded-control h-11 w-full" />;
}

/*
 * None is drawn on the server: each waits for the server's own list before it
 * says anything, and drawn there its code was in the page's first load.
 *
 * The binding names these, and every shipping route carries the binding.
 * The rule builder, the prices, the region picker and the settings rows are drawn only on
 * the forms that name them, so each is fetched when one of those forms draws it;
 * what a form needs before that, the empty value and the checks, stays here.
 */
const RulesField = dynamic(() => import("./rules-field").then((module) => module.RulesField), {
  loading: ControlPlaceholder,
  ssr: false,
});
const PricesField = dynamic(() => import("./prices-field").then((module) => module.PricesField), {
  loading: ControlPlaceholder,
  ssr: false,
});
const RegionsField = dynamic(() => import("./rules-field").then((module) => module.RegionsField), {
  loading: ControlPlaceholder,
  ssr: false,
});
const SettingsField = dynamic(
  () => import("./settings-field").then((module) => module.SettingsField),
  { loading: ControlPlaceholder, ssr: false },
);

registerField<RuleList>(
  RULES,
  {
    control: RulesField,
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

registerField<Price[]>(
  PRICES,
  {
    control: PricesField,
    empty: () => [],
    parse: pricesOf,
    isEmpty: (value) => pricesOf(value).length === 0,
    validate: (value) => (pricesAreValid(value) ? null : { key: "rows-invalid" }),
  },
  { replace: true },
);

registerField<string[]>(
  REGIONS,
  {
    control: RegionsField,
    empty: () => [],
    parse: strings,
    isEmpty: (value) => strings(value).length === 0,
  },
  { replace: true },
);

registerField<Setting[]>(
  SETTINGS,
  {
    control: SettingsField,
    empty: () => [],
    parse: asSettings,
    isEmpty: (value) => asSettings(value).length === 0,
    validate: validateSettings,
  },
  { replace: true },
);
