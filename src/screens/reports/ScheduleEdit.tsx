"use client";
import * as React from "react";

import { ErrorState } from "@/components/ui/error-state";
import { SkeletonText } from "@/components/ui/skeleton";
import { replaceReportSchedule } from "@/lib/api/generated/quarkino-operations";
import { ReadFailure } from "@/lib/pages/blocks";
import { PageForm } from "@/lib/pages/lazy-page-form";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { FIELDS, THIS_SCHEDULE } from "./schedules";
import { scheduleBody, scheduleValues, type Schedule } from "./reports";

/** The form that makes a schedule, filled in: a save sends the whole of it again. */
export function ScheduleEdit() {
  const { config, offered, params, perform, t, tools } = usePage();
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
        await perform(replaceReportSchedule, { body: scheduleBody(values) });
        back();
      }}
    />
  );
}
