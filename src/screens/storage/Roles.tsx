"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { NativeSelect } from "@/components/ui/native-select";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import {
  setStorageFallbackLocation,
  setStorageMirrorLocation,
  setStoragePrivateLocation,
} from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import { Chips } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";

import type { Status } from "./storage";

interface ChoiceProps {
  id: string;
  label: string;
  help: string;
  /** What it names now; `null` is the empty choice. */
  current: string | null;
  /** What the empty choice is called. */
  none: string;
  /** The locations it may name. The current one is offered whatever it is. */
  names: readonly string[];
  operation: Operation;
}

/**
 * One of the instance's pointers at a location, and the control that moves it.
 * It is kept by the server, so the control says what the server says until a
 * different choice is saved; a refusal is the server's sentence, under it.
 */
function Choice({ id, label, help, current, none, names, operation }: ChoiceProps) {
  const { offered, perform, reading } = usePage();
  const { words } = reading;
  const toast = useToast();
  const [value, setValue] = React.useState(current ?? "");
  const [saving, setSaving] = React.useState(false);
  const [failure, setFailure] = React.useState<string | null>(null);
  const may = offered(operation);
  const offeredNames = current && !names.includes(current) ? [current, ...names] : names;
  const changed = value !== (current ?? "");

  const save = async () => {
    setSaving(true);
    setFailure(null);
    try {
      await perform(operation, { body: { location: value === "" ? null : value } });
      toast({ title: words("role-saved", { role: label }), variant: "success" });
    } catch (error) {
      setFailure(isAppError(error) ? error.message : words("role-not-saved"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="flex flex-col gap-2"
      data-role={id}
      onSubmit={(event) => {
        event.preventDefault();
        if (changed && !saving) void save();
      }}
    >
      <FormField label={label} description={help} error={failure}>
        <NativeSelect
          dir="ltr"
          value={value}
          disabled={!may || saving}
          onChange={(event) => setValue(event.target.value)}
        >
          <option value="">{none}</option>
          {offeredNames.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      {may && changed && (
        <div>
          <Button type="submit" size="sm" loading={saving}>
            {words("save")}
          </Button>
        </div>
      )}
    </form>
  );
}

/**
 * Where new files go, and the two pointers a migration's window uses.
 *
 * The active location has no control: it moves only when a migration that
 * switches to its target completes. The private location is a private one, or
 * none, which follows the active location. The fallback and the mirror are any
 * location but the active one, or none, and the mirror is never a public one,
 * because it receives private files.
 */
export function Roles({ status }: { status: Status }) {
  const { words } = usePage().reading;
  const others = status.locations.filter(({ name }) => name !== status.activeLocation);
  const isPrivate = status.locations.filter(({ isPublic }) => !isPublic);
  // A choice that is saved again under the same answer starts again from it.
  const keyOf = (id: string, current: string | null) => `${id}:${current ?? ""}`;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{words("where-files-go")}</CardTitle>
        <CardDescription>{words("where-files-go-body")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="flex flex-col gap-1.5">
          <p className="text-theme-sm text-foreground font-medium">{words("active")}</p>
          <p className="flex flex-wrap items-center gap-2">
            <Chips chips={[{ label: status.activeLocation, tone: "progress" }]} />
          </p>
          <p className="text-theme-sm text-foreground-muted leading-prose">
            {words("active-help")}
          </p>
          {status.environmentLocation !== status.activeLocation && (
            <p className="text-theme-sm text-foreground-muted leading-prose">
              {words("environment-help", { name: status.environmentLocation })}
            </p>
          )}
        </div>
        <Choice
          key={keyOf("private", status.privateLocationSet ? status.privateLocation : null)}
          id="private"
          label={words("private")}
          help={words("private-help")}
          current={status.privateLocationSet ? status.privateLocation : null}
          none={words("private-follows", { name: status.activeLocation })}
          names={isPrivate.map(({ name }) => name)}
          operation={setStoragePrivateLocation}
        />
        <Choice
          key={keyOf("fallback", status.fallbackLocation)}
          id="fallback"
          label={words("fallback")}
          help={words("fallback-help")}
          current={status.fallbackLocation}
          none={words("none")}
          names={others.map(({ name }) => name)}
          operation={setStorageFallbackLocation}
        />
        <Choice
          key={keyOf("mirror", status.mirrorLocation)}
          id="mirror"
          label={words("mirror")}
          help={words("mirror-help")}
          current={status.mirrorLocation}
          none={words("none")}
          names={others.filter(({ isPublic }) => !isPublic).map(({ name }) => name)}
          operation={setStorageMirrorLocation}
        />
      </CardContent>
    </Card>
  );
}
