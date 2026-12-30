"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { SaveBar } from "@/components/ui/save-bar";
import { SearchInput } from "@/components/ui/search-input";
import { SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { isAppError, type AppError } from "@/lib/api/app-error";
import { getRole, setRoleCapabilities } from "@/lib/api/generated/quarkino-operations";
import { useSession } from "@/lib/api/react/SessionProvider";
import { useUnsavedWork } from "@/lib/api/react/unsaved-work";
import type { Answer } from "@/lib/api/shapes";
import { PageColumns, ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import {
  everyCapability,
  nameIn,
  read,
  scopesOf,
  SCOPES,
  write,
  type Capabilities,
  type Grantable,
  type Role,
  type Scope,
} from "./capabilities";
import { CapabilityName } from "./CapabilityName";
import { roleName } from "./system-roles";
import { leavesNoAdministrator, NoAdministrator } from "../users/no-administrator";

/** One capability as the editor lists it. */
type Row = Pick<Grantable, "key" | "developerOnly"> & { owner: string | null };

/** The whole set a role holds, by what may be given on this instance. */
export function CapabilityEditor() {
  const { config, offered, params, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const { session } = useSession();
  const toast = useToast();
  const asked = useRecord<Role>({
    operation: getRole,
    pick: (answer: Answer<"getRole">) => answer.role,
  });
  const vocabulary = useRecord<readonly Grantable[]>(everyCapability);
  // Only what was touched: a role read again while this is open keeps the rest.
  const [edits, setEdits] = React.useState<Readonly<Record<string, Scope>>>({});
  const [search, setSearch] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  // The version the first touch was made on. What was touched goes over the set
  // as it was read, so a set somebody saved since is refused and not undone.
  const [version, setVersion] = React.useState<string>();
  const [failure, setFailure] = React.useState<string | null>(null);
  const [alone, setAlone] = React.useState<AppError>();

  const role = asked.record;
  const listed = vocabulary.record;
  const held = scopesOf(role?.capabilities ?? []);
  const changed = Object.entries(edits).filter(([key, scope]) => scope !== scopeIn(held, key));
  useUnsavedWork(changed.length > 0);

  if (session && !offered(setRoleCapabilities)) return <ErrorState kind="forbidden" />;
  const failed = role ? vocabulary : asked;
  if (!role || !listed) {
    return failed.error ? (
      <ReadFailure error={failed.error} onRetry={() => void failed.refetch()} />
    ) : (
      <SkeletonText lines={8} />
    );
  }

  const rows: Row[] = [
    ...listed,
    // A module that was turned off: the role keeps it, and nobody can see it go.
    ...[...held.keys()]
      .filter((key) => !listed.some((one) => one.key === key))
      .map((key) => ({ key, developerOnly: false, owner: null })),
  ];
  const wanted = search.trim().toLocaleLowerCase();
  const found = rows.filter(({ key }) =>
    `${key} ${nameIn(listed, key)}`.toLocaleLowerCase().includes(wanted),
  );
  const owners = [...new Set(found.map(({ owner }) => owner))];

  const mine = new Set((session?.capabilities ?? []).map((one) => read(one).key));
  const lacks = (key: string) => mine.size > 0 && !mine.has("instance:manage") && !mine.has(key);

  const save = async () => {
    setSaving(true);
    setFailure(null);
    const next = new Map([...held, ...Object.entries(edits)]);
    try {
      await perform(setRoleCapabilities, {
        body: {
          // The server's own words for them, and it refuses one it does not know.
          capabilities: [...next].flatMap(([key, scope]) =>
            scope === "none" ? [] : [write(key, scope)],
          ) as Capabilities,
          version: version ?? role.version,
        },
      });
      setEdits({});
      toast({ title: t("views.grants.submit.toast"), variant: "success" });
      tools.go("detail");
    } catch (error) {
      if (leavesNoAdministrator(error)) {
        setAlone(error);
        return;
      }
      setFailure(isAppError(error) ? error.message : tPages("not-saved-body"));
      if (isAppError(error) && error.changedSinceRead) {
        // Said once. The set is read again under what was touched, and a second
        // save is made knowing what it goes over.
        setVersion(undefined);
        tools.refresh();
      }
    } finally {
      setSaving(false);
    }
  };

  const view = config.views.grants!;

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      {alone && <NoAdministrator error={alone} onClose={() => setAlone(undefined)} />}
      {failure !== null && (
        <div role="alert">
          <Alert variant="danger" title={words("not-saved")} message={failure} />
        </div>
      )}
      <PageColumns
        main={
          <>
            <SearchInput
              value={search}
              onValueChange={setSearch}
              aria-label={words("find")}
              placeholder={words("find")}
            />
            {found.length === 0 && (
              <EmptyState
                title={words("nothing-found")}
                action={
                  <Button type="button" variant="outline" onClick={() => setSearch("")}>
                    {words("clear")}
                  </Button>
                }
              />
            )}
            {owners.map((owner) => (
              <Card key={owner ?? ""}>
                <CardHeader>
                  <CardTitle>
                    {owner === null
                      ? words("unlisted")
                      : owner === "kernel"
                        ? words("from-core")
                        : words("from-module", { owner })}
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-6">
                  {found
                    .filter((row) => row.owner === owner)
                    .map(({ key, developerOnly }) => {
                      const scope = edits[key] ?? scopeIn(held, key);
                      const notes = [
                        developerOnly && words("install-only"),
                        lacks(key) && words("not-held"),
                        key === "users:manage" && words("gives-roles"),
                      ].filter((note) => note !== false);
                      const id = `capability-${key.replace(":", "-")}`;
                      return (
                        <div key={key} className="flex flex-col gap-2">
                          <span id={id} className="text-theme-sm">
                            <CapabilityName capability={key} />
                          </span>
                          <RadioGroup
                            aria-labelledby={id}
                            aria-describedby={notes.length > 0 ? `${id}-notes` : undefined}
                            className="grid grid-cols-2 gap-2 lg:grid-cols-4"
                            value={scope}
                            disabled={saving || role.isSystem}
                            onValueChange={(next) => {
                              setVersion((first) => first ?? role.version);
                              setEdits((current) => ({ ...current, [key]: next as Scope }));
                            }}
                          >
                            {SCOPES.map((one) => (
                              <RadioGroupItem key={one} value={one} appearance="card">
                                {words(`scope.${one}`)}
                              </RadioGroupItem>
                            ))}
                          </RadioGroup>
                          {notes.length > 0 && (
                            <p id={`${id}-notes`} className="text-theme-xs text-foreground-muted">
                              {notes.join(" ")}
                            </p>
                          )}
                        </div>
                      );
                    })}
                </CardContent>
              </Card>
            ))}
          </>
        }
        side={
          <>
            <Card>
              <CardHeader>
                <CardTitle>{words("for-role", { name: roleName(role, words) })}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-theme-sm text-foreground-muted">
                  {words("whom", { count: role.userCount })}
                </p>
              </CardContent>
            </Card>
            {role.isSystem && (
              <Alert variant="info" title={words("system-title")} message={words("system-body")} />
            )}
          </>
        }
      />
      {!role.isSystem && (
        <SaveBar
          submitLabel={view.kind === "custom" && view.submit ? t(view.submit.label) : ""}
          onCancel={() => tools.go("detail", params)}
          saving={saving}
          disabled={changed.length === 0}
          dirty={changed.length > 0}
          status={changed.length > 0 ? words("changed", { count: changed.length }) : undefined}
        />
      )}
    </form>
  );
}

const scopeIn = (held: ReadonlyMap<string, Scope>, key: string): Scope => held.get(key) ?? "none";
