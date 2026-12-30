import type { Answer } from "@/lib/api/shapes";

export type Report = Answer<"getRetentionReport">;
export type Dry = Answer<"dryRunRetention">;
export type Uncovered = Report["notCovered"][number];
export type Purged = Answer<"purgeRetentionNow">;

/**
 * The setting that holds a table's window, for the tables that have one. No
 * answer says it, so this is the core's own list; any other table has none.
 */
export const WINDOW_SETTING: Readonly<Record<string, string>> = {
  LoginAttempt: "security_log_retention_days",
  IdempotencyRecord: "security_idempotency_retention_days",
  TransferRowError: "export_file_retention_days",
  SupportVisitRead: "support_read_retention_days",
  UploadGrant: "upload_grant_retention_days",
  UserNotification: "notifications_inbox_retention_days",
  HelpdeskConversation: "helpdesk_retention_days",
  EntryVisit: "visit_retention_days",
};
