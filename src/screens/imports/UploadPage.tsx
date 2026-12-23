"use client";
import { Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DropZone } from "@/components/ui/drop-zone";
import { ErrorState } from "@/components/ui/error-state";
import { FactList } from "@/components/ui/fact-list";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { SkeletonText } from "@/components/ui/skeleton";
import { listImporters, uploadImport } from "@/lib/api/generated/quarkino-operations";
import { isAppError } from "@/lib/api/app-error";
import type { Answer } from "@/lib/api/shapes";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePageHeading } from "@/lib/pages/own-heading";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { importerWords, type Importer } from "./imports";

/**
 * One import: what its file must hold, the values it asks for, the file, and
 * the way on to the job it opens. The upload is a form (the parameters first,
 * then the file), and the server's refusal is shown in the words it sent.
 */
export function UploadPage() {
  const { params, reading, tools, perform, offered } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const key = params.key ?? "";
  const all = useRecord<Importer[]>({
    operation: listImporters,
    pick: (answer: Answer<"listImporters">) => answer.importers ?? [],
  });
  const picker = React.useRef<HTMLInputElement>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [values, setValues] = React.useState<Record<string, string>>({});
  const [busy, setBusy] = React.useState(false);
  const [refusal, setRefusal] = React.useState<string | null>(null);
  const named = all.record?.find((one) => one.key === key);
  // Which import this is, under the page's name: «قیمت‌ها · catalog.prices».
  usePageHeading(
    null,
    named
      ? words("upload-of", { name: importerWords.label(named.key, named.label, words), key })
      : null,
  );

  if (all.error && !all.record) {
    return <ReadFailure error={all.error} onRetry={() => tools.refresh()} />;
  }
  if (!all.record) return <SkeletonText lines={6} />;
  const importer = all.record.find((one) => one.key === key);
  if (!importer) return <ErrorState kind="not-found" />;
  const columns = importer.columns ?? [];
  const asked = importer.columnParams ?? [];
  const ready =
    file !== null && asked.every((one) => !one.required || (values[one.key ?? ""] ?? "").trim());

  const send = async () => {
    if (!file) return;
    setBusy(true);
    setRefusal(null);
    try {
      // The parameters come before the file: the server reads them off the file's own part.
      const form = new FormData();
      const given = Object.fromEntries(
        Object.entries(values).filter(([, value]) => value.trim() !== ""),
      );
      if (Object.keys(given).length > 0) form.append("params", JSON.stringify(given));
      form.append("file", file, file.name);
      const answer = (await perform(uploadImport, { params: { key }, body: form })) as {
        job?: { id?: string };
      };
      const id = answer.job?.id;
      if (id) tools.go("preview", { key, id });
      else setRefusal(words("upload-no-job"));
    } catch (error) {
      setRefusal(isAppError(error) ? error.message : words("upload-failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader>
          <CardTitle>
            <span dir="auto">{importerWords.label(importer.key, importer.label, words)}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <FactList
            items={[
              {
                id: "f-key",
                label: words("f-key"),
                value: <code dir="ltr">{importer.key}</code>,
                missingReason: tPages("not-set"),
              },
              ...(importerWords.description(importer.key, importer.description, words)
                ? [
                    {
                      id: "f-about",
                      label: words("f-about"),
                      value: importerWords.description(importer.key, importer.description, words),
                      missingReason: tPages("not-set"),
                    },
                  ]
                : []),
              {
                id: "f-match",
                label: words("f-match"),
                value: importer.matchColumns?.join(", ") || words("none"),
                missingReason: tPages("not-set"),
              },
            ]}
          />
          <div>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                tools.open(
                  "template",
                  importer,
                  importerWords.label(importer.key, importer.label, words),
                )
              }
            >
              {words("template")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {offered(uploadImport) && (
        <Card>
          <CardHeader>
            <CardTitle>{words("file")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {asked.length > 0 && (
              <div className="flex flex-col gap-3">
                {asked.map((one) => (
                  <FormField
                    key={one.key}
                    label={one.key ?? ""}
                    required={one.required === true}
                    description={words("params")}
                  >
                    <Input
                      dir="ltr"
                      value={values[one.key ?? ""] ?? ""}
                      onChange={(event) =>
                        setValues({ ...values, [one.key ?? ""]: event.target.value })
                      }
                    />
                  </FormField>
                ))}
              </div>
            )}
            <DropZone
              onFiles={(files) => setFile(files[0] ?? null)}
              disabled={busy}
              label={words("drop-here")}
              activeLabel={words("drop-now")}
              description={words("file-help")}
              icon={<Upload aria-hidden="true" />}
            >
              {/* form-primitive-escape: not a control — a hidden mechanism a browser
                  will only open a file picker from, driven by the Button beside it. */}
              <input
                ref={picker}
                type="file"
                aria-hidden="true"
                tabIndex={-1}
                className="sr-only"
                accept=".csv,.xlsx,.jsonl"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => picker.current?.click()}
              >
                {words("choose-file")}
              </Button>
            </DropZone>
            <p className="text-foreground-muted" aria-live="polite">
              {file ? words("chosen", { name: file.name }) : words("no-file")}
            </p>
            {refusal && <Alert variant="danger" title={words("upload-failed")} message={refusal} />}
            <div>
              <Button type="button" disabled={!ready || busy} onClick={() => void send()}>
                {busy ? words("uploading") : words("upload")}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{words("up-columns")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-2">
            {columns.map((column) => (
              <li key={column.key}>
                <code dir="ltr" className="font-medium">
                  {column.key}
                </code>{" "}
                <span className="text-foreground-muted">
                  {column.label} · {column.readOnly ? words("read-only") : words("writable")}
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{words("tips")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-3">
            {(["1", "2", "3"] as const).map((n) => (
              <li key={n}>
                <span className="font-medium">{words(`tips-${n}`)}</span>
                <span className="text-foreground-muted block">{words(`tips-${n}b`)}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
