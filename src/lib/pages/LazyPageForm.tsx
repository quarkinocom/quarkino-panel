"use client";

import dynamic from "next/dynamic";
import * as React from "react";

import { Skeleton } from "@/components/ui/skeleton";

/** Three fields' worth of label and control, until the form arrives. */
function FormPlaceholder() {
  return (
    <div className="flex flex-col gap-5">
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex flex-col gap-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="rounded-control h-11 w-full" />
        </div>
      ))}
    </div>
  );
}

/**
 * The page form, loaded when a form is drawn rather than with the route.
 *
 * A form brings the field registry with it — every control a schema form can
 * draw, the date and time pickers, the media and reference pickers, the
 * combobox — and a list or a record page draws no form until somebody asks
 * for one. Imported statically, all of that was in the first load of every
 * page the engine draws. A route that draws a form on the server still has the
 * chunk in its first load, which is the right place for it.
 */
export const PageForm = dynamic(() => import("./PageForm").then((module) => module.PageForm), {
  loading: () => <FormPlaceholder />,
});
