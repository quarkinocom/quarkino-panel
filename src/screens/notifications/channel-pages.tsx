"use client";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { ErrorState } from "@/components/ui/error-state";
import { FormField } from "@/components/ui/form-field";
import { NativeSelect } from "@/components/ui/native-select";
import { SchemaForm } from "@/components/ui/schema-form";
import { SkeletonText } from "@/components/ui/skeleton";
import { isAppError, type AppError } from "@/lib/api/app-error";
import {
  createNotificationChannel,
  listNotificationChannels,
  updateNotificationChannel,
} from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import { useSession } from "@/lib/api/react/SessionProvider";
import type { Answer, Body } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import { PageColumns, ReadFailure } from "@/lib/pages/blocks";
import { registerPageFields } from "@/lib/pages/fields";
import { placeRefusal } from "@/lib/pages/PageForm";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import {
  changedConfig,
  configFrom,
  connectionFields,
  connectionOf,
  nameField,
  otherProvider,
  parsedConfig,
  providersOf,
  routingFields,
  routingOf,
  text,
} from "./channel-form";
import { ownFields, thisChannel, type Channel, type ConfigField } from "./notifications";

registerPageFields();

const OTHER = "other";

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
 * A channel starts from its provider, whose fields are its own. The server names
 * them only on a channel that exists, so a provider without one here is set up
 * by its code and its configuration as the provider's documentation has it.
 */
export function NewChannel() {
  const { config, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const [chosen, setChosen] = React.useState<string | null>(null);
  const refused = useRefused(createNotificationChannel);
  const read = useRecord<readonly Channel[]>({
    operation: listNotificationChannels,
    pick: (answer: Answer<"listNotificationChannels">) => answer.channels,
  });
  const view = config.views.channelNew!;
  if (view.kind !== "custom" || !view.submit) return null;
  if (refused) return <ErrorState kind="forbidden" />;
  if (!read.record) return <Waiting read={read} />;

  const known = providersOf(read.record);
  const provider = chosen ?? [...known.keys()][0] ?? OTHER;
  const declared = known.get(provider);

  const send = async (values: FormValues) => {
    const own = declared ? configFrom(declared, values.config) : parsedConfig(values.config);
    // Its field has refused what is no JSON. This is JSON, and not an object.
    if (!own) {
      throw {
        code: "VALIDATION_ERROR",
        status: 422,
        message: words("no-config"),
        fields: { config: words("no-config") },
      } satisfies AppError;
    }
    const { destinationMatch, ...routing } = routingOf(values);
    const created = (await perform(createNotificationChannel, {
      body: {
        type: declared ? provider : text(values.type),
        name: text(values.name),
        config: own,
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
          <FormField label={words("provider")} description={words("provider-help")}>
            <NativeSelect value={provider} onChange={(event) => setChosen(event.target.value)}>
              {[...known.keys()].map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
              <option value={OTHER}>{words("provider-other")}</option>
            </NativeSelect>
          </FormField>
          <SchemaForm
            // Another provider asks for other things, a secret among them.
            key={provider}
            fields={[
              nameField(reading),
              ...(declared ? connectionFields(declared, reading) : otherProvider(reading)),
              ...routingFields(reading),
            ]}
            defaultValues={{ isActive: true }}
            submitLabel={t(view.submit.label)}
            successMessage={t(view.submit.toast ?? view.submit.label)}
            saveBar={{ onCancel: () => tools.go("channels") }}
            onSubmit={send}
          />
        </div>
      }
      side={
        <Alert variant="info" title={words("after-saving")} message={words("after-saving-body")} />
      }
    />
  );
}

const same = (one: unknown, other: unknown) => JSON.stringify(one) === JSON.stringify(other);

export function EditChannel() {
  const { config, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const refused = useRefused(updateNotificationChannel);
  const read = useRecord(thisChannel);
  const view = config.views.channelEdit!;
  if (view.kind !== "custom" || !view.submit) return null;
  if (refused) return <ErrorState kind="forbidden" />;
  const channel = read.record;
  if (!channel) return <Waiting read={read} />;

  const { configFields: declared } = channel;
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
            <bdi>{channel.type}</bdi>
            {" · "}
            {words("provider-fixed")}
          </p>
          <SchemaForm
            fields={[
              nameField(reading),
              ...connectionFields(declared, reading, channel),
              ...routingFields(reading),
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
            onSubmit={send}
          />
        </div>
      }
      side={
        <Alert variant="warning" title={words("why-again")} message={words("why-again-body")} />
      }
    />
  );
}
