import type { Answer } from "@/lib/api/shapes";

export type Report = Answer<"getRetentionReport">;
export type Dry = Answer<"dryRunRetention">;
export type Uncovered = Report["notCovered"][number];
export type Purged = Answer<"purgeRetentionNow">;
