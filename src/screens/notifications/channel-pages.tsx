"use client";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { ErrorState } from "@/components/ui/error-state";
import { FormField } from "@/components/ui/form-field";
import { NativeSelect } from "@/components/ui/native-select";
import { SchemaForm } from "@/components/ui/schema-form";
import { SkeletonText } from "@/components/ui/skeleton";
import { isAppError, type AppError } from "@/lib/api/app-error";
import {
  createNotificationChannel,
  listFeatures,
  listNotificationProviders,
  updateNotificationChannel,
} from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import { useSession } from "@/lib/api/react/SessionProvider";
import type { Answer, Body } from "@/lib/api/shapes";
import { humanised } from "@/lib/pages/described-fields";
import type { FormValues } from "@/lib/forms/types";
import { PageColumns, ReadFailure } from "@/lib/pages/blocks";
import { useChoices } from "@/lib/pages/choices";
import { registerPageFields } from "@/lib/pages/fields";
import { placeRefusal } from "@/lib/pages/PageForm";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import {
  changedConfig,
  configFrom,
  connectionFields,
  connectionOf,
  nameField,
  providerAbout,
  providersOf,
  routingFields,
  routingOf,
  scopesHeldSecret,
  secretsToRetype,
  text,
  useHasWords,
  type ProviderChoice,
} from "./channel-form";
import { useProviderName } from "./providers";
import { KINDS, ownFields, thisChannel, type ConfigField, type Kind } from "./notifications";

registerPageFields();

type Feature = Answer<"listFeatures">["features"][number];
const FEATURES = [
  {
    id: "feature",
    choices: {
      operation: listFeatures,
      pick: ({ features }: Answer<"listFeatures">) => features,
      choice: ({ key, label }: Feature) => ({ value: key, label }),
    },
  },
];

/** The server names the provider's fields bare, and here they stand under `config`. */
const placed =
  (declared: readonly ConfigField[] | undefined) =>
  (error: unknown): never => {
    const paths = new Map(ownFields(declared).map(({ name }) => [name, `config.${name}`]));
    throw isAppError(error) ? placeRefusal(error, paths, []) : error;
  };

/** Nobody signed in is not somebody refused: the page guard deals with them. */
function useRefused(operation: Operation) {
  const { offered } = usePage();
  const { session } = useSession();
  return session !== null && session !== undefined && !offered(operation);
}

function Waiting({
  read,
}: {
  read: { data: unknown; error: AppError | null; refetch: () => unknown };
}) {
  if (read.error) return <ReadFailure error={read.error} onRetry={() => void read.refetch()} />;
  return <SkeletonText lines={6} />;
}

/**
 * A channel starts from its provider, whose fields are its own. The server lists
 * every provider with what it asks for, a module's included, so the form is
 * drawn from that list and from nothing the panel keeps.
 */
export function NewChannel() {
  const { config, leaving, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const has = useHasWords();
  const [chosen, setChosen] = React.useState<string | null>(null);
  const refused = useRefused(createNotificationChannel);
  const read = useRecord<readonly ProviderChoice[]>({
    operation: listNotificationProviders,
    pick: providersOf,
  });
  const view = config.views.channelNew!;
  if (view.kind !== "custom" || !view.submit) return null;
  if (refused) return <ErrorState kind="forbidden" />;
  if (!read.record) return <Waiting read={read} />;

  const providers = read.record;
  const open = providers.filter(({ featureOff }) => featureOff === null);
  const provider = open.find(({ type }) => type === chosen) ?? open[0];
  const closed = [
    ...new Map(
      providers.flatMap(({ kind, featureOff }) => (featureOff ? [[kind, featureOff]] : [])),
    ),
  ];
  if (!provider) {
    return (
      <Alert variant="info" title={words("no-providers")} message={words("no-providers-body")} />
    );
  }
  const declared = provider.fields;
  const about = providerAbout(provider.type, reading, has);
  const kinds = [
    ...KINDS.filter((kind) => providers.some((one) => one.kind === kind)),
    ...new Set(providers.map(({ kind }) => kind).filter((kind) => !KINDS.includes(kind as Kind))),
  ];

  const send = async (values: FormValues) => {
    const { destinationMatch, ...routing } = routingOf(values);
    const created = (await perform(createNotificationChannel, {
      body: {
        type: provider.type,
        name: text(values.name),
        config: configFrom(declared, values.config),
        ...routing,
        ...(destinationMatch.length > 0 ? { destinationMatch } : {}),
      } satisfies Body<"createNotificationChannel">,
    }).catch(placed(declared))) as Answer<"createNotificationChannel">;
    tools.go("channel", { id: created.id });
  };

  return (
    <PageColumns
      main={
        <div className="flex flex-col gap-5">
          <FormField label={words("provider")} description={about ?? words("provider-help")}>
            <NativeSelect
              value={provider.type}
              disabled={leaving}
              onChange={(event) => setChosen(event.target.value)}
            >
              {kinds.map((kind) => (
                <optgroup
                  key={kind}
                  label={has(`kind.${kind}`) ? words(`kind.${kind}`) : humanised(kind)}
                >
                  {providers
                    .filter((one) => one.kind === kind)
                    .map(({ type, name, featureOff }) => (
                      <option key={type} value={type} disabled={featureOff !== null}>
                        {featureOff === null ? name : words("kind-off", { provider: name })}
                      </option>
                    ))}
                </optgroup>
              ))}
            </NativeSelect>
          </FormField>
          <SchemaForm
            // Another provider asks for other things, a secret among them.
            key={provider.type}
            fields={[
              nameField(reading),
              ...connectionFields(declared, reading, { has }),
              ...routingFields(reading, provider.kind),
            ]}
            defaultValues={{ isActive: true }}
            submitLabel={t(view.submit.label)}
            successMessage={t(view.submit.toast ?? view.submit.label)}
            saveBar={{ onCancel: () => tools.go("channels") }}
            disabled={leaving}
            onSubmit={send}
          />
        </div>
      }
      side={
        <div className="flex flex-col gap-5">
          {closed.map(([kind, feature]) => (
            <FeatureFirst key={kind} kind={kind} feature={feature} />
          ))}
          <Alert
            variant="info"
            title={words("after-saving")}
            message={words("after-saving-body")}
          />
        </div>
      }
    />
  );
}

/** A kind that cannot have a channel yet, and where what it waits for is switched on. */
function FeatureFirst({ kind, feature }: { kind: string; feature: string }) {
  const { offered, reading } = usePage();
  const { words } = reading;
  const has = useHasWords();
  const { byId } = useChoices(FEATURES);
  return (
    <Alert
      variant="info"
      title={has(`kind.${kind}`) ? words(`kind.${kind}`) : humanised(kind)}
      message={
        <div className="flex flex-col items-start gap-3">
          <p>
            {words("feature-first", {
              kind: has(`kind.${kind}`) ? words(`kind.${kind}`) : humanised(kind),
              feature: byId.feature!.find(({ value }) => value === feature)?.label ?? feature,
            })}
          </p>
          {offered(listFeatures) && (
            <Button asChild size="sm" variant="outline">
              <Link href="/system/features">{words("to-features")}</Link>
            </Button>
          )}
        </div>
      }
    />
  );
}

const same = (one: unknown, other: unknown) => JSON.stringify(one) === JSON.stringify(other);

export function EditChannel() {
  const { config, leaving, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const refused = useRefused(updateNotificationChannel);
  const has = useHasWords();
  const providerName = useProviderName();
  const read = useRecord(thisChannel);
  // What is typed, for what it changes about the secrets held.
  const [typed, setTyped] = React.useState<unknown>(undefined);
  const view = config.views.channelEdit!;
  if (view.kind !== "custom" || !view.submit) return null;
  if (refused) return <ErrorState kind="forbidden" />;
  const channel = read.record;
  if (!channel) return <Waiting read={read} />;

  const { configFields: declared } = channel;
  const retype = typed === undefined ? [] : secretsToRetype(channel, typed, reading, has);
  const send = async (values: FormValues) => {
    const connected = changedConfig(channel, values.config);
    const { destinationMatch, isActive, isDefault } = routingOf(values);
    await perform(updateNotificationChannel, {
      params: { id: channel.id },
      // The connection and the routing only where they changed: either may be
      // refused, and a new name should not have to wait for them.
      body: {
        name: text(values.name),
        ...(Object.keys(connected).length > 0 ? { config: connected } : {}),
        ...(same(destinationMatch, channel.destinationMatch ?? []) ? {} : { destinationMatch }),
        ...(isActive === channel.isActive ? {} : { isActive }),
        ...(isDefault === channel.isDefault ? {} : { isDefault }),
      } satisfies Body<"updateNotificationChannel">,
    }).catch(placed(declared));
    tools.go("channel", { id: channel.id });
  };

  return (
    <PageColumns
      main={
        <div className="flex flex-col gap-5">
          <p className="text-theme-sm text-foreground-muted">
            <bdi>{providerName(channel.type)}</bdi>
            {" · "}
            {words("provider-fixed")}
          </p>
          <SchemaForm
            fields={[
              nameField(reading),
              ...connectionFields(declared, reading, { stored: channel, has }),
              ...routingFields(reading, channel.kind),
            ]}
            defaultValues={{
              name: channel.name,
              config: connectionOf(channel),
              destinationMatch: channel.destinationMatch ?? [],
              isActive: channel.isActive,
              isDefault: channel.isDefault,
            }}
            submitLabel={t(view.submit.label)}
            successMessage={t(view.submit.toast ?? view.submit.label)}
            saveBar={{ onCancel: () => tools.go("channel", { id: channel.id }) }}
            onChange={(values) => setTyped(values.config)}
            disabled={leaving}
            onSubmit={send}
          />
        </div>
      }
      side={
        // Only where a held secret is tied to where the channel points, and said
        // as a warning once that has been changed and the secret not typed again.
        scopesHeldSecret(channel) ? (
          <div role="status">
            <Alert
              variant={retype.length > 0 ? "warning" : "info"}
              title={words("why-again")}
              message={
                retype.length > 0
                  ? words("retype-now", {
                      secrets: new Intl.ListFormat(reading.locale, { type: "conjunction" }).format(
                        retype,
                      ),
                    })
                  : words("why-again-body")
              }
            />
          </div>
        ) : undefined
      }
    />
  );
}
