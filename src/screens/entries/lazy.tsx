"use client";

import dynamic from "next/dynamic";

import { SkeletonText } from "@/components/ui/skeleton";

/**
 * The entries screen's two forms, loaded when one is drawn.
 *
 * Both register the page's whole field registry and draw a `SchemaForm`: the
 * date and time pickers, the combobox, the media and taxonomy pickers and the
 * rest. Imported statically, all of it was in the first load of the list and
 * the trash as well as of the form, which made this the heaviest route in the
 * panel. `lib/pages/lazy-page-form.tsx` does the same for the engine's own
 * forms, for the same reason.
 */
export const ContentForm = dynamic(
  () => import("./ContentForm").then((module) => module.ContentForm),
  // The placeholder `ContentForm` itself draws while it reads what it needs.
  { loading: () => <SkeletonText lines={6} /> },
);

/** Opened from a record's menu, so nothing is drawn until it arrives. */
export const SpecsDialog = dynamic(() =>
  import("./SpecsDialog").then((module) => module.SpecsDialog),
);
