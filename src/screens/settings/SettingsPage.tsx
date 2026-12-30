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
import { deleteSettingOverride, updateSetting } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import { PageColumns, ReadFailure } from "@/lib/pages/blocks";
import { registerPageFields } from "@/lib/pages/fields";
import { usePage } from "@/lib/pages/PageProvider";
import { currentOf } from "@/lib/workspace/resolve";
import { useWorkspace } from "@/lib/workspace/WorkspaceProvider";

import {
  byGroup,
  fieldOf,
  groupName,
  heldBy,
  isChanged,
  sentFor,
  shown,
  useSettings,
  type Setting,
} from "./settings";

registerPageFields();

/** One group of settings at a time, each of its fields a value of its own. */
export function SettingsPage() {
  const { offered, reading, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const router = useRouter();
  const wanted = useSearchParams().get("group");
  const { data: settings, error, refetch } = useSettings();
  const [dirty, setDirty] = React.useState(false);
  const [leavingFor, setLeavingFor] = React.useState<string | null>(null);

  if (!settings) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={8} />
    );
  }
  const groups = byGroup(settings);
  const current = groups.find(([group]) => group === wanted) ?? groups[0];
  if (!current) return <EmptyState title={words("no-settings")} action={null} />;
  const [group, own] = current;
  const overrides = settings.filter(({ overridden }) => overridden);
  const addressOf = (id: string) => `?${new URLSearchParams({ group: id })}`;

  return (
    <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
      <nav aria-label={words("groups")} className="xl:w-52 xl:shrink-0">
        <ul className="flex flex-wrap gap-1 xl:flex-col">
          {groups.map(([id]) => (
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
                <span dir="auto">{groupName(id, reading)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0 flex-1">
        <PageColumns
          main={<GroupForm key={group} group={group} settings={own} onDirty={setDirty} />}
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
  group: string;
  settings: readonly Setting[];
  onDirty: (dirty: boolean) => void;
}) {
  const { config, offered, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const [partial, setPartial] = React.useState<{ saved: number; total: number } | null>(null);
  // What the server last had, by key: a value that was saved is not sent again
  // by the try that repeats the refused ones.
  const [held, setHeld] = React.useState(
    () => new Map(settings.map((setting) => [setting.key, heldBy(setting, reading)])),
  );
  // The version each was read at, and after a save the one the answer gives.
  const [versions, setVersions] = React.useState(
    () => new Map(settings.map(({ key, version }) => [key, version])),
  );
  const view = config.views.page!;
  const submit = view.kind === "custom" ? view.submit : undefined;
  const fields = settings.map((setting) => fieldOf(setting, reading));

  const save = async (values: FormValues) => {
    setPartial(null);
    const changed = fields.filter((field) =>
      isChanged(field, held.get(field.key), values[field.key]),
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
            value: sentFor(values[key]),
            version: read.get(key) ?? settings.find((one) => one.key === key)?.version,
          } satisfies Body<"updateSetting">,
        })) as Answer<"updateSetting">;
        now.set(key, values[key]);
        read.set(key, setting.version);
      } catch (error) {
        last = isAppError(error)
          ? error
          : { code: TRANSPORT_ERROR.UNKNOWN, message: tPages("not-saved-body"), status: 0 };
        refused[key] = last.fields?.value ?? last.message;
        if (last.changedSinceRead) {
          // Said once. The setting is read again, and a second save is made
          // knowing that it goes over somebody else's.
          read.delete(key);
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
        <CardTitle>{groupName(group, reading)}</CardTitle>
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
        <SchemaForm
          fields={fields}
          defaultValues={Object.fromEntries(held)}
          onChange={() => onDirty(true)}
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
