"use client";
import dynamic from "next/dynamic";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading-level";
import { Modal, ModalBody, ModalHeader } from "@/components/ui/modal";
import { RecordActions, type RecordAction } from "@/components/ui/record-actions";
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
import { SectionCard } from "@/lib/pages/block-card";
import { PageIcon } from "@/lib/pages/icons";
import { PageHeaderActions } from "@/lib/pages/own-heading";
import { Note } from "@/lib/pages/PageDialogs";

import {
  kindName,
  objectsAt,
  rolesOf,
  unrecordedRows,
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

/** How many rows name a location, by the kind of file they are for. */
function Files({ place, onClose }: { place: Place; onClose: () => void }) {
  const { reading } = usePage();
  const { words, locale } = reading;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <ModalHeader
        title={words("files-at", { name: place.name })}
        description={words("files-at-body")}
      />
      <ModalBody>
        <dl className="text-theme-sm grid grid-cols-2 gap-x-4 gap-y-3">
          {Object.entries(place.objects).map(([kind, count]) => (
            <React.Fragment key={kind}>
              <dt className="text-foreground-muted">{kindName(kind, reading)}</dt>
              <dd className="text-foreground">{formatNumber(count, { locale })}</dd>
            </React.Fragment>
          ))}
        </dl>
      </ModalBody>
    </Modal>
  );
}

/** The three facts over the table: where new files go, public and private, and what has no place. */
function Facts({ status }: { status: Status }) {
  const { words, locale } = usePage().reading;
  const facts = [
    { id: "fact-new", value: status.activeLocation, code: true },
    { id: "fact-private", value: status.privateLocation, code: true },
    { id: "fact-unrecorded", value: formatNumber(unrecordedRows(status), { locale }) },
  ];
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {facts.map(({ id, value, code }) => (
        <Card key={id} className="gap-1 px-4 py-3">
          <Heading className="text-theme-xs text-foreground-muted font-medium">{words(id)}</Heading>
          <span className="text-foreground min-w-0 text-lg font-semibold break-words">
            {code ? <bdi dir="ltr">{value}</bdi> : value}
          </span>
        </Card>
      ))}
    </div>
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
  const [counted, setCounted] = React.useState<Place | null>(null);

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

  /** What can be done with a location: nothing that acts on one whose settings are gone. */
  const actionsOf = (place: Place): RecordAction[] => {
    const own = configured?.find(({ name }) => name === place.name);
    const fromPanel = place.configured && place.source === "panel";
    const holds = objectsAt(place) > 0;
    return [
      ...(place.configured && offered(testStorageLocation)
        ? [
            {
              id: "test",
              label: words("test"),
              icon: <PageIcon name="check" />,
              onSelect: () => void test(place.name),
            },
          ]
        : []),
      {
        id: "files",
        label: words("files-by-kind"),
        icon: <PageIcon name="barChart" />,
        onSelect: () => setCounted(place),
      },
      ...(fromPanel && own && offered(updateStorageLocation)
        ? [
            {
              id: "edit",
              label: words("edit"),
              icon: <PageIcon name="edit" />,
              onSelect: () => setEditing({ mode: "edit", location: own, holds }),
            },
          ]
        : []),
      ...(fromPanel && !holds && offered(deleteStorageLocation)
        ? [
            {
              id: "remove",
              label: words("remove"),
              icon: <PageIcon name="trash" />,
              onSelect: () => setRemoving(place.name),
            },
          ]
        : []),
    ];
  };

  return (
    <div className="flex flex-col gap-5">
      {offered(createStorageLocation) && (
        <PageHeaderActions>
          <Button
            type="button"
            startIcon={<PageIcon name="plus" />}
            onClick={() => setEditing({ mode: "create" })}
          >
            {words("new-location")}
          </Button>
        </PageHeaderActions>
      )}
      <Facts status={status} />
      <SectionCard title={words("all-locations")} flush>
        {configuredFailed && (
          <p className="text-theme-sm text-warning-strong leading-prose px-4 pb-3" role="status">
            {words("configured-failed")}
          </p>
        )}
        <TableScroll label={words("locations")} pinFirstColumn>
          <Table>
            <TableCaption visuallyHidden>{words("locations")}</TableCaption>
            <TableHeader>
              <TableRow>
                {["name", "answers", "used-as", "files", "used-by", "source"].map((column) => (
                  <TableHead key={column}>{words(`column.${column}`)}</TableHead>
                ))}
                <TableHead>
                  <span className="sr-only">{words("column.actions")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {status.locations.map((place) => {
                const roles = roleChips(place.name);
                return (
                  <TableRow key={place.name}>
                    <TableHead scope="row">
                      <span className="flex flex-col items-start gap-0.5">
                        <bdi dir="ltr" className="text-foreground font-medium">
                          {place.name}
                        </bdi>
                        <span className="text-theme-xs text-foreground-muted font-normal">
                          {place.configured
                            ? `${words(`kind.${place.kind}`)} · ${words(place.isPublic ? "public" : "private-bucket")}`
                            : words("not-on-server")}
                        </span>
                      </span>
                    </TableHead>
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
                    <TableCell>{roles.length > 0 ? <Chips chips={roles} /> : "—"}</TableCell>
                    <TableCell>{formatNumber(objectsAt(place), { locale })}</TableCell>
                    <TableCell>
                      {formatList(
                        place.uploadPolicies.map(({ name }) => name),
                        { locale },
                      ) || "—"}
                    </TableCell>
                    <TableCell>
                      {place.configured ? words(`source.${place.source}`) : "—"}
                    </TableCell>
                    <TableCell>
                      <RecordActions actions={actionsOf(place)} record={place.name} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableScroll>
      </SectionCard>
      <TestResult testing={testing} />
      {status.locations
        .filter(({ configured: known }) => !known)
        .map((place) => (
          <Alert
            key={place.name}
            variant="warning"
            title={words("gone-title", { name: place.name })}
            message={words("gone-body", { count: objectsAt(place) })}
          />
        ))}
      <Note tone="info">
        {words("active-note")}
        {offered(deleteStorageLocation) && ` ${words("kept-holds")}`}
      </Note>
      {counted && <Files place={counted} onClose={() => setCounted(null)} />}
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
    </div>
  );
}
