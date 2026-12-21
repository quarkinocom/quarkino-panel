"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SchemaForm } from "@/components/ui/schema-form";
import { SkeletonText } from "@/components/ui/skeleton";
import { isAppError } from "@/lib/api/app-error";
import { saveTranslations } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import { PageColumns, ReadFailure } from "@/lib/pages/blocks";
import { registerPageFields } from "@/lib/pages/fields";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { changedIn, formOf, heldIn, languageName, thisRecord } from "./translation";

registerPageFields();

/** One record's words in one language, beside what they are made from. */
export function RecordForm() {
  const { config, params, perform, reading, t, viewHref } = usePage();
  const { words } = reading;
  const router = useRouter();
  const asked = useSearchParams().get("language");
  const { record, error, refetch } = useRecord(thisRecord);

  if (!record) {
    if (!error) return <SkeletonText lines={6} />;
    return error.status === 404 ? (
      <ErrorState kind="not-found" />
    ) : (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    );
  }
  const { enabledLocales, defaultLocale, fields } = record;
  if (fields.length === 0) {
    return <EmptyState title={words("no-fields")} action={null} />;
  }
  const language =
    enabledLocales.find((one) => one === asked) ??
    enabledLocales.find((one) => one !== defaultLocale) ??
    defaultLocale;
  const view = config.views.record!;
  const submit = view.kind === "custom" ? view.submit : undefined;
  const coverage = `${viewHref("coverage")}?${new URLSearchParams({
    language,
    kind: params.entityType ?? "",
  })}`;

  const save = async (values: FormValues) => {
    const changed = changedIn(record, language, values);
    const names = Object.keys(changed);
    if (names.length > 0) {
      try {
        await perform(saveTranslations, {
          body: { locale: language, values: changed } satisfies Body<"saveTranslations">,
        });
      } catch (refused) {
        // A text that is too long is refused without its name. Alone, it is that one.
        const [only] = names;
        if (names.length === 1 && isAppError(refused) && refused.fields?.value) {
          throw { ...refused, fields: { [only!]: refused.fields.value } };
        }
        throw refused;
      }
    }
    router.push(coverage);
  };

  return (
    <div className="flex flex-col gap-5">
      <nav aria-label={words("language")} className="flex flex-wrap gap-2">
        {enabledLocales.map((one) => (
          <Button key={one} asChild size="sm" variant={one === language ? "primary" : "outline"}>
            <Link
              href={`?${new URLSearchParams({ language: one })}`}
              replace
              scroll={false}
              aria-current={one === language ? "true" : undefined}
            >
              {languageName(one, reading)}
            </Link>
          </Button>
        ))}
      </nav>
      {language === defaultLocale ? (
        <Alert
          variant="info"
          title={words("record-default")}
          message={words("record-default-body")}
        />
      ) : (
        <PageColumns
          main={
            <SchemaForm
              key={language}
              fields={formOf(record, language, reading)}
              defaultValues={heldIn(record, language)}
              submitLabel={submit ? t(submit.label) : words("translate")}
              successMessage={submit ? t(submit.toast ?? submit.label) : words("translate")}
              saveBar={{ onCancel: () => router.push(coverage) }}
              onSubmit={save}
            />
          }
          side={
            <Alert variant="info" title={words("source-shows")} message={words("empty-means")} />
          }
        />
      )}
    </div>
  );
}
