"use client";

import dynamic from "next/dynamic";
import type * as React from "react";

/**
 * The delivery window's dialog, loaded when it opens.
 *
 * It registers the page's whole field registry and draws a `SchemaForm`, and
 * imported statically all of that was in the first load of every shipping
 * route. `lib/pages/lazy-page-form.tsx` does the same for the engine's forms.
 */
export const WindowDialog = dynamic(() =>
  import("./WindowDialog").then((module) => module.WindowDialog),
);

/**
 * The screen's other dialogs, each loaded when it opens, for the same reason.
 */
export const NewRateDialog = dynamic(() =>
  import("./NewRateDialog").then((module) => module.NewRateDialog),
);
export const SlotDialog = dynamic(() => import("./SlotDialog").then((module) => module.SlotDialog));
export const SecretsDialog = dynamic(() =>
  import("./SecretsDialog").then((module) => module.SecretsDialog),
);
export const MethodBookedDialog = dynamic(() =>
  import("./booked-dialogs").then((module) => module.MethodBookedDialog),
);
export const SlotBookedDialog = dynamic(() =>
  import("./booked-dialogs").then((module) => module.SlotBookedDialog),
);
export const DeleteZoneDialog = dynamic(() =>
  import("./delete-dialogs").then((module) => module.DeleteZoneDialog),
);
export const DeleteCarrierDialog = dynamic(() =>
  import("./delete-dialogs").then((module) => module.DeleteCarrierDialog),
);

/**
 * The hub and the parts of a method's and a carrier's page. Each is drawn on
 * one view, and the forms beside them were carrying all five.
 *
 * A record block's slot takes a function component, and `dynamic` answers
 * with `ComponentType`, whose class half the slot does not accept. `drawn`
 * hands the slot a function that draws the loaded one.
 */
function drawn<P extends object>(Loaded: React.ComponentType<P>) {
  return function Drawn(props: P) {
    return <Loaded {...props} />;
  };
}

export const Hub = dynamic(() => import("./Hub").then((module) => module.Hub));
export const MethodRates = drawn(
  dynamic(() => import("./MethodRates").then((module) => module.MethodRates)),
);
export const MethodRules = drawn(
  dynamic(() => import("./MethodRules").then((module) => module.MethodRules)),
);
// Its list comes from the server's answer, so it is not drawn before one.
export const RuleTypes = drawn(
  dynamic(() => import("./MethodRules").then((module) => module.RuleTypes), { ssr: false }),
);
export const SeatsLeft = drawn(
  dynamic(() => import("./SeatsLeft").then((module) => module.SeatsLeft)),
);
export const CarrierSettings = drawn(
  dynamic(() => import("./carrier-parts").then((module) => module.CarrierSettings)),
);
export const CarrierSecrets = drawn(
  dynamic(() => import("./carrier-parts").then((module) => module.CarrierSecrets)),
);
