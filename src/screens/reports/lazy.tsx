"use client";

import dynamic from "next/dynamic";

import { SkeletonText } from "@/components/ui/skeleton";

/**
 * A report and a schedule's edit, loaded on the pages that draw them.
 *
 * A report brings its question's date range, its chart, its table and its
 * notes, and a schedule's edit its form. Imported statically, every route of
 * the screen carried both, the lists and the new schedule's form included.
 */
const loading = () => <SkeletonText lines={6} />;

export const ReportView = dynamic(
  () => import("./ReportView").then((module) => module.ReportView),
  { loading },
);

export const ScheduleEdit = dynamic(
  () => import("./ScheduleEdit").then((module) => module.ScheduleEdit),
  { loading },
);
