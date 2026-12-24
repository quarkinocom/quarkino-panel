"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { NativeSelect } from "@/components/ui/native-select";
import { SkeletonText } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import {
  listMyNotificationPreferences,
  listMyPreferences,
  updateMyNotificationPreferences,
  updateMyPreferences,
} from "@/lib/api/generated/quarkino-operations";
import { useUnsavedWork } from "@/lib/api/react/unsaved-work";
import type { Answer, NotificationChanges } from "@/lib/api/shapes";
import { formatList } from "@/lib/format";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

type Settings = Answer<"listMyNotificationPreferences">;
type Preferences = Answer<"listMyPreferences">;
type Change = NonNullable<NotificationChanges["preferences"]>[number];
type Cadence = NonNullable<Change["cadence"]>;

const CADENCES: readonly Cadence[] = ["realtime", "hourly", "daily"];

/** The notification groups the panel names in both languages. */
const NAMED_GROUPS: ReadonlySet<string> = new Set([
  "account_security",
  "account_updates",
  "case_progress",
  "claim_progress",
  "community",
  "enquiries",
  "essential_delivery",
  "marketing",
  "membership_lifecycle",
  "membership_reminders",
  "money",
  "order_lifecycle",
  "organization_membership",
  "stock_and_holds",
  "watchlist",
]);

/** Of those, the ones that always reach the person, with the reason why. */
const MANDATORY_REASONS: ReadonlySet<string> = new Set([
  "account_security",
  "essential_delivery",
  "money",
]);
/** Only what the operator touched, and only it is sent. */
interface Edits {
  channels: Readonly<Record<string, Change>>;
  tracking?: boolean;
  others: Readonly<Record<string, boolean>>;
}
const NONE: Edits = { channels: {}, others: {} };

export function NotificationSettings() {
  const { config, offered, perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const settings = useRecord<Settings>({ operation: listMyNotificationPreferences });
  const preferences = useRecord<Preferences>({ operation: listMyPreferences });
  const [edits, setEdits] = React.useState<Edits>(NONE);
  const [saving, setSaving] = React.useState(false);
  const [failure, setFailure] = React.useState<string | null>(null);
  const prefix = React.useId();

  const channels = Object.values(edits.channels);
  const news = channels.length > 0 || edits.tracking !== undefined;
  const others = Object.keys(edits.others).length > 0;
  useUnsavedWork(news || others);

  const failed = settings.record ? preferences : settings;
  if (!settings.record || !preferences.record) {
    return failed.error ? (
      <ReadFailure error={failed.error} onRetry={() => void failed.refetch()} />
    ) : (
      <SkeletonText lines={8} />
    );
  }

  const change = (next: Change) =>
    setEdits((current) => {
      const key = `${next.groupKey} ${next.channelKind}`;
      return {
        ...current,
        channels: { ...current.channels, [key]: { ...current.channels[key], ...next } },
      };
    });

  const save = async () => {
    setSaving(true);
    setFailure(null);
    try {
      // Two calls, because the contract keeps them apart. What the first saved
      // is dropped from the edits, so a second try does not send it again.
      if (news) {
        await perform(updateMyNotificationPreferences, {
          body: {
            ...(channels.length > 0 && { preferences: channels }),
            ...(edits.tracking !== undefined && { tracking: { enabled: edits.tracking } }),
          } satisfies NotificationChanges,
        });
        setEdits((current) => ({ channels: {}, others: current.others }));
      }
      if (others) await perform(updateMyPreferences, { body: edits.others });
      setEdits(NONE);
      toast({ title: t("views.notifications.submit.toast"), variant: "success" });
    } catch (error) {
      setFailure(isAppError(error) ? error.message : tPages("not-saved-body"));
    } finally {
      setSaving(false);
    }
  };

  const view = config.views.notifications!;
  /** The server writes these in English only; the panel names the groups it knows. */
  const named = (key: string) => NAMED_GROUPS.has(key);
  const groupLabel = (group: { key: string; label: string }) =>
    named(group.key) ? words(`group.${group.key}.label`) : group.label;
  const groupNote = (group: { key: string; description?: string | null }) =>
    named(group.key) ? words(`group.${group.key}.description`) : group.description;
  /** Why a group always reaches the person: the panel's words where it has them. */
  const reasonOf = (group: { key: string; mandatoryReason?: string | null }) =>
    named(group.key) && MANDATORY_REASONS.has(group.key)
      ? words(`group.${group.key}.reason`)
      : group.mandatoryReason;
  const canSave = offered(updateMyNotificationPreferences);

  return (
    <div className="flex flex-col gap-6">
      {failure !== null && (
        <div role="alert">
          <Alert variant="danger" title={words("save-failed")} message={failure} />
        </div>
      )}
      {settings.record.groups.map((group) => {
        const label = groupLabel(group);
        const reason = group.mandatory ? reasonOf(group) : null;
        const note = groupNote(group);
        return (
          <Card key={group.key}>
            <CardHeader>
              <CardTitle>{label}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {note && <p className="text-theme-sm text-foreground-muted">{note}</p>}
              {group.mandatory ? (
                // Nothing here can be changed, so nothing here is a control.
                <div className="flex flex-col gap-2">
                  <span className="text-theme-sm text-foreground font-medium">
                    {words("channels")}
                  </span>
                  <p className="bg-surface-raised text-theme-sm text-foreground rounded-panel px-4 py-3">
                    {formatList(
                      group.channels
                        .filter((channel) => channel.enabled)
                        .map((channel) => words(`channel.${channel.channelKind}`)),
                      { locale: reading.locale },
                    )}
                  </p>
                  <p className="text-theme-xs text-foreground-muted">
                    {reason ? words("mandatory-because", { reason }) : words("mandatory")}
                  </p>
                </div>
              ) : (
                <>
                  <fieldset className="flex flex-col gap-2">
                    <legend className="text-theme-sm text-foreground mb-2 font-medium">
                      {words("channels")}
                    </legend>
                    <div className="flex flex-wrap gap-x-6 gap-y-3">
                      {group.channels.map((channel) => {
                        const edit = edits.channels[`${group.key} ${channel.channelKind}`];
                        const name = words(`channel.${channel.channelKind}`);
                        return (
                          <label
                            key={channel.channelKind}
                            className="text-theme-sm text-foreground flex items-center gap-2"
                          >
                            <Checkbox
                              aria-label={`${label}: ${name}`}
                              checked={edit?.enabled ?? channel.enabled}
                              disabled={!canSave || saving}
                              onCheckedChange={(next) =>
                                change({
                                  groupKey: group.key,
                                  channelKind: channel.channelKind,
                                  enabled: next === true,
                                })
                              }
                            />
                            <span aria-hidden="true">{name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                  {group.channels.map((channel) => {
                    // Only a channel that gathers what it sends has a cadence to choose.
                    if (channel.cadence === null) return null;
                    const edit = edits.channels[`${group.key} ${channel.channelKind}`];
                    const enabled = edit?.enabled ?? channel.enabled;
                    const id = `${prefix}-${group.key}-${channel.channelKind}`;
                    const name = words(`channel.${channel.channelKind}`);
                    return (
                      <div key={channel.channelKind} className="flex flex-col gap-2">
                        <label htmlFor={id} className="text-theme-sm text-foreground font-medium">
                          {words("cadence-label", { channel: name })}
                        </label>
                        <NativeSelect
                          id={id}
                          value={edit?.cadence ?? channel.cadence}
                          disabled={!enabled || !canSave || saving}
                          onChange={(event) =>
                            change({
                              groupKey: group.key,
                              channelKind: channel.channelKind,
                              cadence: event.target.value as Cadence,
                            })
                          }
                        >
                          {CADENCES.map((one) => (
                            <option key={one} value={one}>
                              {words(`cadence.${one}`)}
                            </option>
                          ))}
                        </NativeSelect>
                      </div>
                    );
                  })}
                </>
              )}
            </CardContent>
          </Card>
        );
      })}

      <Card>
        <CardHeader>
          <CardTitle>{words("other-preferences")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ItemGroup separated>
            <Item>
              <ItemContent>
                <ItemTitle>{words("tracking")}</ItemTitle>
              </ItemContent>
              <ItemActions>
                <Switch
                  aria-label={words("tracking")}
                  checked={edits.tracking ?? settings.record.tracking.enabled}
                  disabled={!canSave || saving}
                  onCheckedChange={(tracking) => setEdits((current) => ({ ...current, tracking }))}
                />
              </ItemActions>
            </Item>
            {(preferences.record.preferences ?? []).flatMap((preference) => {
              const { key, label, description, value } = preference;
              if (!key) return [];
              return (
                <Item key={key}>
                  <ItemContent>
                    <ItemTitle>{label ?? key}</ItemTitle>
                    {description && <ItemDescription>{description}</ItemDescription>}
                  </ItemContent>
                  <ItemActions>
                    <Switch
                      aria-label={label ?? key}
                      checked={edits.others[key] ?? value ?? false}
                      disabled={saving}
                      onCheckedChange={(next) =>
                        setEdits((current) => ({
                          ...current,
                          others: { ...current.others, [key]: next },
                        }))
                      }
                    />
                  </ItemActions>
                </Item>
              );
            })}
          </ItemGroup>
        </CardContent>
      </Card>

      {view.kind === "custom" && view.submit && canSave && (
        <div>
          <Button
            type="button"
            loading={saving}
            disabled={!news && !others}
            onClick={() => void save()}
          >
            {t(view.submit.label)}
          </Button>
        </div>
      )}
    </div>
  );
}
