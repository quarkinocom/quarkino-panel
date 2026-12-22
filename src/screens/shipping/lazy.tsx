"use client";

import dynamic from "next/dynamic";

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
export const DeleteZoneDialog = dynamic(() =>
  import("./delete-dialogs").then((module) => module.DeleteZoneDialog),
);
export const DeleteCarrierDialog = dynamic(() =>
  import("./delete-dialogs").then((module) => module.DeleteCarrierDialog),
);
