"use client";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonText } from "@/components/ui/skeleton";
import { isAppError } from "@/lib/api/app-error";
import { replaceReportSchedule } from "@/lib/api/generated/quarkino-operations";
import { ReadFailure } from "@/lib/pages/blocks";
import { PageForm } from "@/lib/pages/lazy-page-form";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { FIELDS, THIS_SCHEDULE, twinOf } from "./schedules";
import { scheduleBody, scheduleValues, type Schedule } from "./reports";

/** The form that makes a schedule, filled in: a save sends the whole of it again. */
export function ScheduleEdit() {
  const { config, offered, params, perform, reading, t, tools, viewHref } = usePage();
  const [lead, setLead] = React.useState<ReturnType<typeof twinOf>>(null);
  const { record, data, error, refetch } = useRecord<Schedule>(THIS_SCHEDULE);
  const form = config.views.schedForm!;
  const { submit } = config.views.schedEdit as { submit: { label: string; toast: string } };

  if (!offered(replaceReportSchedule)) return <ErrorState kind="forbidden" />;
  if (!record) {
    if (error) return <ReadFailure error={error} onRetry={() => void refetch()} />;
    return data ? <ErrorState kind="not-found" /> : <SkeletonText lines={8} />;
  }
  if (form.kind !== "form") return null;
  const back = () => tools.go("schedule", { id: params.id! });
  return (
    <div className="flex flex-col gap-4">
      {lead && (
        <Button asChild variant="outline" className="self-start">
          <Link href={viewHref(lead.view, lead.params)}>{lead.label}</Link>
        </Button>
      )}
      <PageForm
        groups={form.sections.map(({ id, title, description, fields }) => ({
          id,
          title: t(title),
          description: description && t(description),
          fields,
        }))}
        bindings={FIELDS}
        initial={scheduleValues(record)}
        about={record}
        editing
        submitLabel={t(submit.label)}
        successMessage={t(submit.toast)}
        saveBar={{ onCancel: back }}
        onSubmit={async (values) => {
          setLead(null);
          try {
            await perform(replaceReportSchedule, { body: scheduleBody(values) });
          } catch (refusal) {
            if (isAppError(refusal)) setLead(twinOf(refusal, reading));
            throw refusal;
          }
          back();
        }}
      />
    </div>
  );
}
