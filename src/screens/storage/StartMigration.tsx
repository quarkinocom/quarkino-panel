"use client";
import { useSearchParams } from "next/navigation";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { FormField } from "@/components/ui/form-field";
import { NativeSelect } from "@/components/ui/native-select";
import { SkeletonText } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { isAppError } from "@/lib/api/app-error";
import { getStorageStatus, startStorageMigration } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { useSession } from "@/lib/api/react/SessionProvider";

import { Refusal } from "./Refusal";
import { unrecordedRows, type Status } from "./storage";

/**
 * Asks for a migration between two locations.
 *
 * Counting comes first: "count only" is on until the operator turns it off, so
 * the first press moves nothing and answers how many rows of each kind would
 * go, and how many of them are private. A finished count links back here with
 * the same two locations and counting off. Switching to the target is only for
 * a move, and only from the active location; the server says so when it is not.
 */
export function StartMigration() {
  const { offered, perform, reading, tools } = usePage();
  const { words } = reading;
  const { session } = useSession();
  const asked = useSearchParams();
  const status = useRecord<Status>({ operation: getStorageStatus });
  const [source, setSource] = React.useState(asked.get("source") ?? "");
  const [target, setTarget] = React.useState(asked.get("target") ?? "");
  const [dryRun, setDryRun] = React.useState(asked.get("count") !== "0");
  const [activate, setActivate] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [failure, setFailure] = React.useState<string | null>(null);
  const [sending, setSending] = React.useState(false);

  // Nobody signed in is not somebody refused: the page guard deals with them.
  if (session && !offered(startStorageMigration)) return <ErrorState kind="forbidden" />;
  if (!status.record) {
    return status.error ? (
      <Refusal error={status.error} onRetry={() => void status.refetch()} />
    ) : (
      <SkeletonText lines={6} />
    );
  }
  const names = status.record.locations
    .filter(({ configured }) => configured)
    .map(({ name }) => name);
  const from = source || status.record.activeLocation;
  const unrecorded = unrecordedRows(status.record);

  const send = async () => {
    if (!target || target === from) return setProblem(words("target-required"));
    setProblem(null);
    setFailure(null);
    setSending(true);
    try {
      const body: Body<"startStorageMigration"> = {
        source: from,
        target,
        dryRun,
        activate: !dryRun && activate,
      };
      const answer = (await perform(startStorageMigration, {
        body,
      })) as Answer<"startStorageMigration">;
      tools.go("migration", { id: answer.migration.id });
    } catch (error) {
      setFailure(isAppError(error) ? error.message : words("not-started"));
      setSending(false);
    }
  };

  return (
    <Card>
      <CardContent>
        <form
          noValidate
          className="flex max-w-2xl flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!sending) void send();
          }}
        >
          {unrecorded > 0 && (
            <Alert
              variant="warning"
              title={words("unrecorded-title", { count: unrecorded })}
              message={words("unrecorded-body")}
            />
          )}
          {failure !== null && (
            <div role="alert">
              <Alert variant="danger" title={words("not-started")} message={failure} />
            </div>
          )}
          <FormField label={words("field.source")} description={words("field.source-help")}>
            <NativeSelect
              dir="ltr"
              value={from}
              disabled={sending}
              onChange={(event) => setSource(event.target.value)}
            >
              {names.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField
            label={words("field.target")}
            description={words("field.target-help")}
            error={problem ?? undefined}
            required
          >
            <NativeSelect
              dir="ltr"
              value={target}
              disabled={sending}
              onChange={(event) => setTarget(event.target.value)}
            >
              <option value="">{words("choose")}</option>
              {names
                .filter((name) => name !== from)
                .map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
            </NativeSelect>
          </FormField>
          <FormField
            label={words("field.dry-run")}
            description={words("field.dry-run-help")}
            orientation="horizontal"
          >
            <Switch checked={dryRun} disabled={sending} onCheckedChange={setDryRun} />
          </FormField>
          <FormField
            label={words("field.activate")}
            description={dryRun ? words("field.activate-counting") : words("field.activate-help")}
            orientation="horizontal"
          >
            <Switch
              checked={!dryRun && activate}
              disabled={sending || dryRun}
              onCheckedChange={setActivate}
            />
          </FormField>
          <div>
            <Button type="submit" loading={sending}>
              {dryRun ? words("count-now") : words("move-now")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
