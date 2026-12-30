"use client";

import dynamic from "next/dynamic";

import { SkeletonText } from "@/components/ui/skeleton";
import { drawn } from "@/lib/pages/drawn";

/** The desk itself: its lists beside it, the canned replies and the bans, carry none of it. */
const loading = () => <SkeletonText lines={6} />;

export const Desk = drawn(
  dynamic(() => import("./Desk").then((module) => module.Desk), { loading }),
);

/** The dialogs, each loaded when it opens. */
export const FiltersDialog = dynamic(() =>
  import("./FiltersDialog").then((module) => module.FiltersDialog),
);
export const AssignDialog = dynamic(() =>
  import("./hand-over-dialogs").then((module) => module.AssignDialog),
);
export const TransferDialog = dynamic(() =>
  import("./hand-over-dialogs").then((module) => module.TransferDialog),
);
export const OverCapacityDialog = dynamic(() =>
  import("./small-dialogs").then((module) => module.OverCapacityDialog),
);
export const RequesterSheet = dynamic(() =>
  import("./small-dialogs").then((module) => module.RequesterSheet),
);
