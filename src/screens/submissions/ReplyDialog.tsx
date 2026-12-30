"use client";
import * as React from "react";

import { isAppError } from "@/lib/api/app-error";
import { getSubmission, replyToSubmission } from "@/lib/api/generated/quarkino-operations";
import { useApi } from "@/lib/api/react/hooks";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps, FieldBindings } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

import { DialogForm } from "../orders/DialogForm";
import { nameOf, repliesOf, type Lead } from "./submissions";

const fields: FieldBindings = {
  to: { name: "to" },
  body: { name: "body", rules: { minLength: 1, maxLength: 5000 } },
};

/**
 * A reply that nobody can take back. Core has no key for the attempt, so one
 * whose answer never came is not sent again blind: the lead is read, and
 * where it holds the reply now, it was sent.
 */
export function ReplyDialog({ record, onClose }: CustomDialogProps) {
  const lead = record as Lead;
  const { perform, tools } = usePage();
  const api = useApi();
  const id = lead.id ?? "";

  const before = "replyCount" in lead ? (lead.replyCount ?? 0) : repliesOf(lead).length;
  /** Whether the lead holds this reply now, after a request nobody answered. */
  const arrived = async (body: string) => {
    const { submission } = await api.request<Answer<"getSubmission">>({
      method: getSubmission.method,
      path: fillPath(getSubmission.path, { id }),
    });
    const now = submission ? repliesOf(submission) : [];
    return now.length > before && now.some((one) => one.body === body);
  };

  return (
    <DialogForm
      id="reply"
      values={{ name: nameOf(lead) }}
      bindings={fields}
      initial={{ to: lead.contactEmail ?? "", body: "" }}
      onClose={onClose}
      onSubmit={async (values) => {
        const body = String(values.body ?? "").trim();
        try {
          await perform(replyToSubmission, {
            params: { id },
            body: { body } satisfies Body<"replyToSubmission">,
          });
        } catch (error) {
          // The server's own answer is said as it is; only silence is looked into.
          if (!isAppError(error) || (error.status !== 0 && error.status < 500)) throw error;
          if (!(await arrived(body).catch(() => false))) throw error;
          tools.refresh();
        }
        onClose();
      }}
    />
  );
}
