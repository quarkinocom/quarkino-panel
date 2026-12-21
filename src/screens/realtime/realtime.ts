import type { Answer } from "@/lib/api/shapes";

export type Overview = Answer<"getRealtimeOverview">;
export type Process = Overview["processes"][number];
export type LastHour = Overview["totals"]["lastHour"];

/** Every way an event was dropped in the hour, added up. */
export const droppedIn = (hour: LastHour): number =>
  hour.droppedFeatureOff + hour.droppedSlowReader + hour.droppedStoreUnreachable;

/** Connections turned away, whichever limit it was. */
export const refusedIn = (hour: LastHour): number => hour.refusedPerPerson + hour.refusedPerProcess;
