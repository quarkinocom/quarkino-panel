"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Chips } from "@/lib/pages/cells";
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
  const groupNote = (group: {
    key: string;
    mandatory: boolean;
    mandatoryReason?: string | null;
    description?: string | null;
  }) => {
    if (!named(group.key)) {
      return group.mandatory && group.mandatoryReason ? group.mandatoryReason : group.description;
    }
    return group.mandatory && MANDATORY_REASONS.has(group.key)
      ? words(`group.${group.key}.reason`)
      : words(`group.${group.key}.description`);
  };
  const canSave = offered(updateMyNotificationPreferences);

  return (
    <div className="flex flex-col gap-6">
      {failure !== null && (
        <div role="alert">
          <Alert variant="danger" title={words("save-failed")} message={failure} />
        </div>
      )}
      {settings.record.groups.map((group) => (
        <Card key={group.key}>
          <CardHeader className="flex-wrap items-center justify-between">
            <CardTitle>{groupLabel(group)}</CardTitle>
            {group.mandatory && <Chips chips={[{ tone: "info", label: words("mandatory") }]} />}
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-theme-sm text-foreground-muted">{groupNote(group)}</p>
            <ItemGroup separated>
              {group.channels.map((channel) => {
                const edit = edits.channels[`${group.key} ${channel.channelKind}`];
                const enabled = edit?.enabled ?? channel.enabled;
                const cadence = edit?.cadence ?? channel.cadence;
                const target = { groupKey: group.key, channelKind: channel.channelKind };
                const name = words(`channel.${channel.channelKind}`);
                return (
                  <Item key={channel.channelKind} className="flex-wrap">
                    <ItemContent className="min-w-40">
                      <ItemTitle>{name}</ItemTitle>
                    </ItemContent>
                    <ItemActions>
                      {enabled && cadence && (
                        <NativeSelect
                          aria-label={words("cadence-label", { channel: name })}
                          value={cadence}
                          disabled={!canSave || saving}
                          onChange={(event) =>
                            change({ ...target, cadence: event.target.value as Cadence })
                          }
                        >
                          {CADENCES.map((one) => (
                            <option key={one} value={one}>
                              {words(`cadence.${one}`)}
                            </option>
                          ))}
                        </NativeSelect>
                      )}
                      <Switch
                        aria-label={`${groupLabel(group)}: ${name}`}
                        checked={enabled}
                        disabled={group.mandatory || !canSave || saving}
                        onCheckedChange={(next) => change({ ...target, enabled: next })}
                      />
                    </ItemActions>
                  </Item>
                );
              })}
            </ItemGroup>
          </CardContent>
        </Card>
      ))}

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
