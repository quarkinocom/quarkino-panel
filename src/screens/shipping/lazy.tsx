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
