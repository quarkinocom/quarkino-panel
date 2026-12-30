"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { SchemaForm } from "@/components/ui/schema-form";
import { SkeletonText } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { isAppError, TRANSPORT_ERROR, type AppError } from "@/lib/api/app-error";
import {
  deleteSettingOverride,
  getSetting,
  updateSetting,
} from "@/lib/api/generated/quarkino-operations";
import { useApi } from "@/lib/api/react/hooks";
import type { Answer, Body } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import { PageColumns, ReadFailure } from "@/lib/pages/blocks";
import { registerPageFields } from "@/lib/pages/fields";
import { usePage } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";
import { currentOf } from "@/lib/workspace/resolve";
import { useWorkspace } from "@/lib/workspace/WorkspaceProvider";

import { registerImageField } from "./image-field";
import {
  byGroup,
  clearKey,
  fieldsOf,
  heldBy,
  isClearable,
  isChanged,
  sentFor,
  shown,
  useSettings,
  type Group,
  type Setting,
} from "./settings";

registerPageFields();
registerImageField();

/** Works only where the instance and the organisation both turn it on. */
const PUSH_PREVIEW = "helpdesk_push_preview";
/** What stands before an order's number counts only while the numbers are a sequence. */
const NUMBER_FORMAT = "order_number_format";
const NUMBER_PREFIX = "order_number_prefix";
const SEQUENCE = "sequence";

/** The prefix under the choice it belongs to, and only where that choice has one. */
function numbered(settings: readonly Setting[], format: unknown): readonly Setting[] {
  const prefix = settings.find(({ key }) => key === NUMBER_PREFIX);
  if (!prefix || !settings.some(({ key }) => key === NUMBER_FORMAT)) return settings;
  return settings.flatMap((one) =>
    one === prefix ? [] : one.key === NUMBER_FORMAT && format === SEQUENCE ? [one, prefix] : [one],
  );
}

/** One group of settings at a time, each of its fields a value of its own. */
export function SettingsPage() {
  const { offered, reading, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const router = useRouter();
  const wanted = useSearchParams().get("group");
  const { data, error, refetch } = useSettings();
  const [dirty, setDirty] = React.useState(false);
  const [leavingFor, setLeavingFor] = React.useState<string | null>(null);

  if (!data) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={8} />
    );
  }
  const groups = byGroup(data);
  const current = groups.find(({ key }) => key === wanted) ?? groups[0];
  if (!current) return <EmptyState title={words("no-settings")} action={null} />;
  const group = current.key;
  const overrides = data.settings.filter(({ overridden }) => overridden);
  const addressOf = (id: string) => `?${new URLSearchParams({ group: id })}`;

  return (
    <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
      <nav aria-label={words("groups")} className="xl:w-52 xl:shrink-0">
        <ul className="flex flex-wrap gap-1 xl:flex-col">
          {groups.map(({ key: id, label }) => (
            <li key={id}>
              <Link
                href={addressOf(id)}
                aria-current={id === group ? "page" : undefined}
                onClick={(event) => {
                  if (!dirty || id === group) return;
                  event.preventDefault();
                  setLeavingFor(id);
                }}
                className={cn(
                  "text-theme-sm rounded-control focus-visible:outline-ring flex min-h-11 items-center px-3 focus-visible:outline-2",
                  id === group
                    ? "bg-primary-subtle text-primary-strong font-medium"
                    : "text-foreground-muted hover:bg-surface-raised hover:text-foreground",
                )}
              >
                <span dir="auto">{label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0 flex-1">
        <PageColumns
          main={
            <GroupForm key={group} group={current} settings={current.settings} onDirty={setDirty} />
          }
          side={
            <>
              {overrides.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>{words("overrides")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ItemGroup separated>
                      {overrides.map((setting) => (
                        <Item key={setting.key} className="flex-wrap">
                          <ItemContent className="min-w-40">
                            <ItemTitle>
                              <span dir="auto">{setting.label}</span>
                            </ItemTitle>
                            <ItemDescription>
                              {words("instance-value", {
                                value: shown(setting, setting.instanceValue, reading),
                              })}
                            </ItemDescription>
                          </ItemContent>
                          {offered(deleteSettingOverride) && (
                            <ItemActions>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                aria-label={`${words("return")}: ${setting.label}`}
                                onClick={() => tools.open("override", setting, setting.label)}
                              >
                                {words("return")}
                              </Button>
                            </ItemActions>
                          )}
                        </Item>
                      ))}
                    </ItemGroup>
                  </CardContent>
                </Card>
              )}
              <Alert variant="info" title={words("separate")} message={words("separate-body")} />
            </>
          }
        />
      </div>
      <ConfirmDialog
        open={leavingFor !== null}
        onOpenChange={(open) => {
          if (!open) setLeavingFor(null);
        }}
        title={words("leave")}
        description={words("leave-body")}
        confirmLabel={words("leave-anyway")}
        cancelLabel={tPages("cancel")}
        onConfirm={() => {
          if (leavingFor === null) return;
          setDirty(false);
          router.replace(addressOf(leavingFor), { scroll: false });
        }}
      />
    </div>
  );
}

/**
 * There is no request that saves several: each changed value goes on its own,
 * and one that is refused stays open with its reason while the rest are saved.
 */
function GroupForm({
  group,
  settings,
  onDirty,
}: {
  group: Group;
  settings: readonly Setting[];
  onDirty: (dirty: boolean) => void;
}) {
  const { config, offered, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const api = useApi();
  const [partial, setPartial] = React.useState<{ saved: number; total: number } | null>(null);
  // What the server last had, by key: a value that was saved is not sent again
  // by the try that repeats the refused ones.
  const [held, setHeld] = React.useState(
    () => new Map(settings.map((setting) => [setting.key, heldBy(setting)])),
  );
  // The version each was read at, and after a save the one the answer gives.
  const [versions, setVersions] = React.useState(
    () => new Map(settings.map(({ key, version }) => [key, version])),
  );
  const view = config.views.page!;
  const submit = view.kind === "custom" ? view.submit : undefined;
  const [format, setFormat] = React.useState<unknown>(() => held.get(NUMBER_FORMAT));
  const fields = numbered(settings, format).flatMap((setting) => fieldsOf(setting, reading));
  const push = settings.find(({ key }) => key === PUSH_PREVIEW);

  const readAgain = (key: string) =>
    api
      .request<Answer<"getSetting">>({ method: "GET", path: fillPath(getSetting.path, { key }) })
      .then(({ setting }) => setting)
      .catch(() => null);

  const save = async (values: FormValues) => {
    setPartial(null);
    // A secret to be emptied is one change, whatever is typed in its own box.
    const cleared = new Set(
      settings
        .filter((one) => isClearable(one) && values[clearKey(one.key)] === true)
        .map(({ key }) => key),
    );
    const known = new Set(settings.map(({ key }) => key));
    const changed = fields.filter(
      ({ key, ...field }) =>
        known.has(key) &&
        (cleared.has(key) || isChanged({ key, ...field }, held.get(key), values[key])),
    );
    const refused: Record<string, string> = {};
    let last: AppError | undefined;
    const now = new Map(held);
    const read = new Map(versions);
    for (const { key } of changed) {
      try {
        const { setting } = (await perform(updateSetting, {
          params: { key },
          body: {
            value: cleared.has(key) ? "" : sentFor(values[key]),
            version: read.get(key) ?? settings.find((one) => one.key === key)?.version,
          } satisfies Body<"updateSetting">,
        })) as Answer<"updateSetting">;
        now.set(key, cleared.has(key) ? "" : values[key]);
        read.set(key, setting.version);
      } catch (error) {
        last = isAppError(error)
          ? error
          : { code: TRANSPORT_ERROR.UNKNOWN, message: tPages("not-saved-body"), status: 0 };
        refused[key] = last.fields?.value ?? last.message;
        if (last.changedSinceRead) {
          // Said once, with what they saved. The next save is made knowing that
          // it goes over somebody else's.
          const theirs = await readAgain(key);
          if (theirs) {
            read.set(key, theirs.version);
            refused[key] = words("theirs", {
              reason: last.message,
              value: shown(theirs, theirs.value, reading),
            });
          } else {
            read.delete(key);
          }
          tools.refresh();
        }
      }
    }
    setHeld(now);
    setVersions(read);
    if (last) {
      const failed = Object.keys(refused).length;
      setPartial({ saved: changed.length - failed, total: changed.length });
      throw { ...last, fields: refused };
    }
    onDirty(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <span dir="auto">{group.label}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {partial && (
          <div role="alert">
            <Alert
              variant="warning"
              title={words("partial")}
              message={words("partial-body", partial)}
            />
          </div>
        )}
        {push && (
          <Alert
            variant="warning"
            title={words("push-title")}
            message={[
              words("push-body"),
              push.overridden &&
                words("push-instance", { value: shown(push, push.instanceValue, reading) }),
            ]
              .filter(Boolean)
              .join(" ")}
          />
        )}
        <SchemaForm
          fields={fields}
          defaultValues={Object.fromEntries(held)}
          onChange={(values) => {
            onDirty(true);
            setFormat(values[NUMBER_FORMAT]);
          }}
          disabled={!offered(updateSetting)}
          submitLabel={t(submit!.label)}
          successMessage={t(submit!.toast!)}
          onSubmit={save}
        />
      </CardContent>
    </Card>
  );
}

/** The page's subtitle, naming the organisation an override is saved in. */
export function SettingsSubtitle() {
  const { reading, t } = usePage();
  const current = currentOf(useWorkspace().state);
  return current ? reading.words("acting-in", { name: current.name }) : t("views.page.subtitle");
}
