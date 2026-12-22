"use client";

import dynamic from "next/dynamic";

import { SkeletonText } from "@/components/ui/skeleton";

/**
 * The screen's three forms, loaded when one is drawn.
 *
 * Each registers the page's whole field registry and draws a `SchemaForm`.
 * Imported statically, all of it was in the first load of every route of the
 * screen, the deliveries and the events lists included.
 * `lib/pages/lazy-page-form.tsx` does the same for the engine's own forms.
 */
const loading = () => <SkeletonText lines={6} />;

export const NewChannel = dynamic(
  () => import("./channel-pages").then((module) => module.NewChannel),
  { loading },
);

export const EditChannel = dynamic(
  () => import("./channel-pages").then((module) => module.EditChannel),
  { loading },
);

export const Template = dynamic(() => import("./Template").then((module) => module.Template), {
  loading,
});
