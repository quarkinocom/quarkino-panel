"use client";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SchemaForm } from "@/components/ui/schema-form";
import { SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { useSession } from "@/lib/api/react/SessionProvider";
import { can } from "@/lib/api/session/capabilities";
import {
  getContentType,
  getContentTypeSaleRules,
  previewContentTypeSaleRules,
  setContentTypeSaleRules,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import { PageColumns, ReadFailure } from "@/lib/pages/blocks";
import { registerPageFields } from "@/lib/pages/fields";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import type { ContentType } from "./content-types";
import type { PreviewRecord } from "./PreviewDialog";
import {
  bodyOf,
  flat,
  formOf,
  heldBy,
  isEmpty,
  placed,
  type SaleRules as Rules,
} from "./sale-rules";

registerPageFields();

/** The rules a type is sold by, as the server describes them to this operator. */
export function SaleRules() {
  const type = useRecord<ContentType>({
    operation: getContentType,
    pick: (answer: Answer<"getContentType">) => answer.contentType,
  });
  // The rules are asked for by the type's key, and the address has its id.
  const key = type.record?.key;
  const rules = useRecord<Rules>(
    key ? { operation: getContentTypeSaleRules, params: () => ({ key }) } : undefined,
  );
  const failed = type.error ? type : rules.error ? rules : null;

  if (key && rules.record) {
    // Read again after a save: the form starts from what was saved.
    return <RulesForm key={rules.record.updatedAt} rules={rules.record} name={type.record?.name} />;
  }
  if (failed?.error?.status === 403) return <ErrorState kind="forbidden" />;
  if (failed?.error)
    return <ReadFailure error={failed.error} onRetry={() => void failed.refetch()} />;
  return <SkeletonText lines={8} />;
}

function RulesForm({ rules, name }: { rules: Rules; name?: string }) {
  const { config, offered, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const toast = useToast();
  const [form, setForm] = React.useState<FormValues>(() => heldBy(rules));
  // Whether the type is sold at all is the shop's setting, and asks for its right.
  const sells = can(useSession().session, "settings:manage");
  const [stale, setStale] = React.useState(false);
  const view = config.views.saleRules!;
  const submit = view.kind === "custom" ? view.submit! : undefined;
  const params = { key: rules.typeKey };

  const preview = async () => {
    const body = bodyOf(rules, form);
    if (isEmpty(body)) return toast({ title: words("nothing-changed"), variant: "info" });
    try {
      const answer = (await perform(previewContentTypeSaleRules, {
        params,
        body,
      })) as PreviewRecord["answer"];
      tools.open("salePreview", { rules, body, answer } satisfies PreviewRecord, name);
    } catch (error) {
      if (!isAppError(error)) throw error;
      toast({ title: error.message, variant: "error", requestId: error.requestId });
    }
  };

  const save = async (values: FormValues) => {
    try {
      await perform(setContentTypeSaleRules, { params, body: bodyOf(rules, values) });
    } catch (error) {
      if (!isAppError(error)) throw error;
      if (error.key === "sale_rules.stale_write") setStale(true);
      throw error.fields ? { ...error, fields: placed(rules, error.fields) } : error;
    }
  };

  // Without a panel there is nothing here this operator may save.
  if (rules.panels.length === 0)
    return (
      <EmptyState title={words("no-panels")} description={words("no-panels-body")} action={null} />
    );
  return (
    <PageColumns
      main={
        <>
          <SchemaForm
            fields={formOf(rules, flat(form), reading, sells)}
            defaultValues={form}
            // Later, because the form says it while it is being drawn.
            onChange={(values) => queueMicrotask(() => setForm(values))}
            disabled={!offered(setContentTypeSaleRules)}
            submitLabel={t(submit!.label)}
            successMessage={t(submit!.toast!)}
            saveBar={{
              onCancel: () => tools.go("detail"),
              conflict: stale ? { onReload: tools.refresh } : undefined,
            }}
            onSubmit={save}
          />
        </>
      }
      side={
        <Alert
          variant="info"
          title={words("preview-first")}
          message={words("preview-body")}
          action={{ label: words("preview"), onSelect: () => void preview() }}
        />
      }
    />
  );
}
