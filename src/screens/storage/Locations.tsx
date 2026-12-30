"use client";
import dynamic from "next/dynamic";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScroll,
} from "@/components/ui/table";
import { isAppError } from "@/lib/api/app-error";
import {
  createStorageLocation,
  deleteStorageLocation,
  testStorageLocation,
  updateStorageLocation,
} from "@/lib/api/generated/quarkino-operations";
import { formatList, formatNumber } from "@/lib/format";
import type { Chip } from "@/lib/pages/binding";
import { Chips } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";
import { CARD_LINK, SectionCard } from "@/lib/pages/block-card";

import {
  kindName,
  objectsAt,
  rolesOf,
  type Location,
  type Place,
  type Status,
  type Tested,
} from "./storage";
import { RemoveLocation } from "./RemoveLocation";
import { TestResult, type Testing } from "./TestResult";

/** The form for a location, loaded when it opens. */
const LocationDialog = dynamic(() =>
  import("./LocationDialog").then((module) => module.LocationDialog),
);

function Files({ place }: { place: Place }) {
  const { reading } = usePage();
  const { words, locale } = reading;
  const total = objectsAt(place);
  if (total === 0) return <>{words("no-files")}</>;
  const kinds = Object.entries(place.objects).filter(([, count]) => count > 0);
  return (
    <span className="flex flex-col gap-0.5">
      <span>{formatNumber(total, { locale })}</span>
      <span className="text-theme-xs text-foreground-muted">
        {kinds
          .map(([kind, count]) => `${kindName(kind, reading)} ${formatNumber(count, { locale })}`)
          .join(" · ")}
      </span>
    </span>
  );
}

type Editing = { mode: "create" } | { mode: "edit"; location: Location; holds: boolean };

/**
 * Every location the instance knows, the panel's and the environment's, with
 * whether it answered and how many stored objects name it. The panel's own can
 * be changed and removed; any of them can be tested.
 *
 * `configured` is the panel's own list, which holds the revision a change is
 * sent against. Without it the rest of the table still stands, and changing a
 * location waits until it can be read.
 */
export function Locations({
  status,
  configured,
  configuredFailed,
  onRoles,
}: {
  status: Status;
  configured: readonly Location[] | undefined;
  configuredFailed: boolean;
  /** To where a location is taken out of a role. */
  onRoles: () => void;
}) {
  const { offered, perform, reading } = usePage();
  const { locale, words } = reading;
  const [editing, setEditing] = React.useState<Editing | null>(null);
  const [removing, setRemoving] = React.useState<string | null>(null);
  const [testing, setTesting] = React.useState<Testing | null>(null);
  const noteId = React.useId();

  const test = async (name: string) => {
    setTesting({ name, state: "running" });
    try {
      const result = (await perform(testStorageLocation, { params: { name } })) as Tested;
      setTesting({ name, state: "answered", result });
    } catch (error) {
      setTesting({
        name,
        state: "unreached",
        message: isAppError(error) && error.message ? error.message : words("test-unreached"),
      });
    }
  };

  const roleChips = (name: string): Chip[] =>
    rolesOf(name, status).map((role) => ({
      label: words(`role.${role}`),
      tone: role === "active" ? "progress" : "info",
    }));

  return (
    <SectionCard
      title={words("locations")}
      flush
      actions={
        offered(createStorageLocation) && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className={CARD_LINK}
            onClick={() => setEditing({ mode: "create" })}
          >
            {words("new-location")}
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-2 px-4 pb-3">
        <p className="text-theme-sm text-foreground-muted leading-prose">
          {words("locations-body")}
        </p>
        {configuredFailed && (
          <p className="text-theme-sm text-warning-strong leading-prose" role="status">
            {words("configured-failed")}
          </p>
        )}
      </div>
      <TableScroll label={words("locations")} pinFirstColumn>
        <Table>
          <TableCaption visuallyHidden>{words("locations")}</TableCaption>
          <TableHeader>
            <TableRow>
              {["name", "kind", "source", "readable", "answers", "files", "used-by", "actions"].map(
                (column) => (
                  <TableHead key={column}>{words(`column.${column}`)}</TableHead>
                ),
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {status.locations.map((place) => {
              const own = configured?.find(({ name }) => name === place.name);
              // Nothing here acts on a name whose settings are not on the server.
              const fromPanel = place.configured && place.source === "panel";
              const holds = objectsAt(place) > 0;
              return (
                <TableRow key={place.name}>
                  <TableHead scope="row">
                    <span className="flex flex-col items-start gap-1">
                      <bdi dir="ltr" className="font-mono">
                        {place.name}
                      </bdi>
                      <Chips chips={roleChips(place.name)} />
                    </span>
                  </TableHead>
                  <TableCell>{words(`kind.${place.kind}`)}</TableCell>
                  <TableCell>{place.configured ? words(`source.${place.source}`) : "—"}</TableCell>
                  <TableCell>
                    <Chips
                      chips={[
                        place.isPublic
                          ? { label: words("public"), tone: "warning" }
                          : { label: words("private-bucket"), tone: "neutral" },
                      ]}
                    />
                  </TableCell>
                  <TableCell>
                    <Chips
                      chips={[
                        !place.configured
                          ? { label: words("not-configured"), tone: "danger" }
                          : place.reachable
                            ? { label: words("reachable"), tone: "success" }
                            : { label: words("unreachable"), tone: "danger" },
                      ]}
                    />
                  </TableCell>
                  <TableCell>
                    <Files place={place} />
                  </TableCell>
                  <TableCell>
                    {formatList(
                      place.uploadPolicies.map(({ name }) => name),
                      { locale },
                    ) || "—"}
                  </TableCell>
                  <TableCell>
                    <span className="flex flex-wrap gap-2">
                      {place.configured && offered(testStorageLocation) && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          loading={testing?.name === place.name && testing.state === "running"}
                          aria-label={words("test-name", { name: place.name })}
                          onClick={() => void test(place.name)}
                        >
                          {words("test")}
                        </Button>
                      )}
                      {fromPanel && offered(updateStorageLocation) && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={!own}
                          aria-label={words("edit-name", { name: place.name })}
                          onClick={() =>
                            own &&
                            setEditing({
                              mode: "edit",
                              location: own,
                              holds,
                            })
                          }
                        >
                          {words("edit")}
                        </Button>
                      )}
                      {fromPanel && offered(deleteStorageLocation) && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={holds}
                          aria-describedby={holds ? `${noteId}-holds` : undefined}
                          aria-label={words("remove-name", { name: place.name })}
                          onClick={() => setRemoving(place.name)}
                        >
                          {words("remove")}
                        </Button>
                      )}
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableScroll>
      {offered(deleteStorageLocation) && (
        <p
          id={`${noteId}-holds`}
          className="text-theme-sm text-foreground-muted leading-prose px-4"
        >
          {words("kept-holds")}
        </p>
      )}
      {status.locations
        .filter(({ configured }) => !configured)
        .map((place) => (
          <Alert
            key={place.name}
            variant="warning"
            className="mx-4"
            title={words("gone-title", { name: place.name })}
            message={words("gone-body", { count: objectsAt(place) })}
          />
        ))}
      <TestResult testing={testing} />
      {editing && (
        <LocationDialog
          location={editing.mode === "edit" ? editing.location : null}
          holds={editing.mode === "edit" && editing.holds}
          migration={status.migration}
          onClose={() => setEditing(null)}
        />
      )}
      {removing !== null && (
        <RemoveLocation
          name={removing}
          configured
          wasMirror={status.formerMirrors.includes(removing)}
          migration={status.migration}
          onRoles={onRoles}
          onClose={() => setRemoving(null)}
        />
      )}
    </SectionCard>
  );
}
