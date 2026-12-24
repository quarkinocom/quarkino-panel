"use client";

import dynamic from "next/dynamic";

/**
 * The move onto a draft, loaded when it opens: it reads the drafts and draws a
 * form, and none of that is needed to list the holds.
 */
export const ConvertDialog = dynamic(() =>
  import("./ConvertDialog").then((module) => module.ConvertDialog),
);
