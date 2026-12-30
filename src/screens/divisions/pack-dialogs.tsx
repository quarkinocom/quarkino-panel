"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { FactList, type Fact } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { SkeletonText } from "@/components/ui/skeleton";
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
import { useToast } from "@/components/ui/toast";
import {
  getDivisionPack,
  installDivisionPack,
  uninstallDivisionPack,
} from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { PackSources } from "./PackSources";
import {
  adoptable,
  countryName,
  heldBy,
  removalLines,
  statusChip,
  type Pack,
  type PackDetail,
  type Removal,
} from "./packs";
import { levelName } from "./places";

/** Asks, sends one call for the pack, and says it is queued: the card follows the job. */
function PackConfirm({
  id,
  pack,
  onClose,
  send,
  children,
  ...props
}: {
  id: string;
  pack: Pack;
  onClose: () => void;
  send: () => Promise<unknown>;
} & Pick<React.ComponentProps<typeof ConfirmDialog>, "children" | "disabled" | "dryRun" | "tone">) {
  const { config, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const dialog = config.dialogs[id]!;
  const values = { name: pack.title, count: pack.install?.conflicts.length || pack.rowCount };
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t(dialog.title, values)}
      description={t(dialog.body ?? dialog.callout!.body, values)}
      confirmLabel={t(dialog.confirm.label)}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        await send();
        toast({ title: t(dialog.toast!), variant: "success" });
      }}
      {...props}
    >
      {children}
    </ConfirmDialog>
  );
}

export function InstallPackDialog({ record, onClose }: CustomDialogProps) {
  const pack = record as Pack;
  const { perform } = usePage();
  return (
    <PackConfirm
      id="installPack"
      // What stopped the last try is not what this one adds.
      pack={{ ...pack, install: null }}
      onClose={onClose}
      send={() => perform(installDivisionPack, { params: { key: pack.key } })}
    />
  );
}

const UPDATED = ["update-new", "update-untouched", "update-kept", "update-gone"];

export function UpdatePackDialog({ record, onClose }: CustomDialogProps) {
  const pack = record as Pack;
  const { perform, reading } = usePage();
  return (
    <PackConfirm
      id="updatePack"
      pack={pack}
      onClose={onClose}
      send={() => perform(installDivisionPack, { params: { key: pack.key } })}
    >
      <ul className="text-theme-sm text-foreground flex list-disc flex-col gap-1 ps-5">
        {UPDATED.map((line) => (
          <li key={line}>{reading.words(line)}</li>
        ))}
      </ul>
    </PackConfirm>
  );
}

/** Every place that stopped an install, and the pack taking them over where it may. */
export function AdoptPackDialog({ record, onClose }: CustomDialogProps) {
  const pack = record as Pack;
  const { perform, reading } = usePage();
  const { words } = reading;
  const conflicts = pack.install?.conflicts ?? [];
  const takes = adoptable(conflicts);
  return (
    <PackConfirm
      id="adoptPack"
      pack={pack}
      onClose={onClose}
      disabled={!takes}
      send={() =>
        perform(installDivisionPack, { params: { key: pack.key }, query: { adopt: "true" } })
      }
    >
      <div className="flex flex-col gap-3">
        {!takes && <Note tone="warning">{words("adopt-not")}</Note>}
        <TableScroll label={words("see-conflicts")}>
          <Table>
            <TableCaption visuallyHidden>{words("see-conflicts")}</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>{words("conflict-place")}</TableHead>
                <TableHead>{words("conflict-row")}</TableHead>
                <TableHead>{words("held-by")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {conflicts.map((one) => (
                <TableRow key={one.key}>
                  <TableHead scope="row">
                    {words("node", { name: one.name, level: levelName(one.level, reading) })}
                  </TableHead>
                  <TableCell>
                    <bdi className="font-mono">{one.key}</bdi>
                  </TableCell>
                  <TableCell>{heldBy(one, reading)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      </div>
    </PackConfirm>
  );
}

/** What an uninstall would do is asked first, and the same call then does it. */
export function UninstallPackDialog({ record, onClose }: CustomDialogProps) {
  const pack = record as Pack;
  const { perform, reading } = usePage();
  const params = { key: pack.key };
  return (
    <PackConfirm
      id="uninstallPack"
      pack={pack}
      onClose={onClose}
      tone="danger"
      dryRun={{
        title: reading.words("what-happens"),
        run: async () =>
          removalLines(
            (await perform(uninstallDivisionPack, {
              params,
              query: { dryRun: "true" },
            })) as Removal,
            reading,
          ),
      }}
      send={() => perform(uninstallDivisionPack, { params })}
    />
  );
}

/** All that the server says of one pack, with how much of it is in the tree. */
export function PackDialog({ record, onClose }: CustomDialogProps) {
  const pack = record as Pack;
  const { config, reading } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const missingReason = tPages("not-set");
  const {
    record: read,
    error,
    refetch,
  } = useRecord<PackDetail>(
    React.useMemo(
      () => ({ operation: getDivisionPack, params: () => ({ key: pack.key }) }),
      [pack.key],
    ),
  );
  const code = (value: string | null | undefined) =>
    value ? <bdi className="font-mono">{value}</bdi> : null;
  const facts = (detail: PackDetail): Fact[] => [
    { id: "key", label: words("pack-key"), value: code(detail.key), missingReason },
    {
      id: "country",
      label: words("country"),
      value: countryName(detail.country, reading),
      missingReason,
    },
    {
      id: "status",
      label: words("status"),
      value: <Chips chips={[statusChip(detail, reading)]} />,
      missingReason,
    },
    {
      id: "installed",
      label: words("installed-version"),
      value: code(detail.install?.version),
      missingReason,
    },
    { id: "ready", label: words("ready-version"), value: code(detail.version), missingReason },
    {
      id: "count",
      label: words("pack-places"),
      value: words("place-count", { count: detail.rowCount }),
      missingReason,
    },
    {
      id: "tree",
      label: words("in-tree"),
      value: words("place-count", { count: detail.inTree.total }),
      missingReason,
    },
    {
      id: "retired",
      label: words("in-tree-retired"),
      value: words("place-count", { count: detail.inTree.retired }),
      missingReason,
    },
    {
      id: "sources",
      label: words("sources"),
      value: <PackSources pack={detail} />,
      missingReason,
    },
    { id: "licence", label: words("licence"), value: code(detail.license), missingReason },
    // The licence asks for the line as it is written, or for none.
    ...(detail.attribution
      ? [
          {
            id: "attribution",
            label: words("attribution"),
            value: <bdi>{detail.attribution}</bdi>,
            missingReason,
          },
        ]
      : []),
  ];
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.pack!} values={{ name: pack.title }} />
      <ModalBody scroll className="flex flex-col gap-4">
        <p className="text-theme-sm text-foreground-muted">{pack.description}</p>
        {read ? (
          <FactList items={facts(read)} layout="aligned" />
        ) : error ? (
          <ReadFailure error={error} onRetry={() => void refetch()} />
        ) : (
          <SkeletonText lines={8} />
        )}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("close")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
