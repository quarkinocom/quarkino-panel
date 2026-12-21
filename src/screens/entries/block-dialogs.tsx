"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Modal, ModalBody } from "@/components/ui/modal";
import { NativeSelect } from "@/components/ui/native-select";
import { SkeletonText } from "@/components/ui/skeleton";
import {
  addEntryBlock,
  listMembershipPlanEntitlements,
  updateEntryBlock,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { FieldMetadata, FormValues } from "@/lib/forms/types";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { ContentForm } from "./ContentForm";
import { columnName, type Block, type PlacedBlock, type PlacedColumn } from "./layout";
import { useLayout } from "./useLayout";
import { useTypeFields } from "./useKnown";

type Around = Pick<
  Body<"updateEntryBlock">,
  "visibleFrom" | "visibleUntil" | "requiresEntitlement"
>;

/** What the holders of a block may be, or `undefined` where that may not be read. */
function useEntitlements() {
  const { offered } = usePage();
  const may = offered(listMembershipPlanEntitlements);
  const { record } = useRecord<Answer<"listMembershipPlanEntitlements">>(
    may ? { operation: listMembershipPlanEntitlements } : undefined,
  );
  return may
    ? (record?.entitlements ?? [])
        .filter(({ surface }) => surface === "content")
        .map(({ key, description }) => ({ value: key, label: description || key }))
    : undefined;
}

/** The fields of a block's type, and when and to whom it shows. */
function BlockForm({
  dialog: id,
  typeId,
  block,
  columns,
  onSend,
  onClose,
}: {
  dialog: "addBlock" | "editBlock";
  typeId: string;
  block?: Block;
  /** For a new one: where it can go. */
  columns?: readonly PlacedColumn[];
  onSend: (
    values: FormValues,
    data: Record<string, unknown> | undefined,
    around: Around,
  ) => Promise<unknown>;
  onClose: () => void;
}) {
  const { config, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const { fields, error, refetch } = useTypeFields(typeId);
  const entitlements = useEntitlements();
  const dialog = config.dialogs[id]!;
  const named = (key: string) => {
    const field = dialog.fields?.find((one) => one.id === key);
    return { label: field ? t(field.label) : key, help: field?.help && t(field.help) };
  };

  if (!fields) {
    return error ? <ReadFailure error={error} onRetry={refetch} /> : <SkeletonText lines={4} />;
  }

  const before: FieldMetadata[] = columns
    ? [
        {
          key: "columnId",
          type: "SELECT",
          ...named("col"),
          required: false,
          config: {
            options: columns.map((column) => ({
              value: column.id,
              label: columnName(column, reading),
            })),
          },
        },
      ]
    : [];
  const after: FieldMetadata[] = [
    { key: "visibleFrom", type: "PAGE_DATETIME", ...named("from"), required: false, width: "half" },
    {
      key: "visibleUntil",
      type: "PAGE_DATETIME",
      ...named("until"),
      required: false,
      width: "half",
    },
    ...(entitlements
      ? [
          {
            key: "requiresEntitlement",
            type: "SELECT",
            ...named("ent"),
            required: false,
            config: { options: entitlements },
          },
        ]
      : []),
  ];

  return (
    <ContentForm
      fields={fields}
      data={block?.data}
      legend={words("block-fields")}
      before={before}
      after={after}
      values={{
        visibleFrom: block?.visibleFrom,
        visibleUntil: block?.visibleUntil,
        requiresEntitlement: block?.requiresEntitlement,
      }}
      submitLabel={t(dialog.confirm.label)}
      successMessage={t(dialog.toast!)}
      cancel={
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("cancel")}
        </Button>
      }
      onSubmit={async (values, data) => {
        const time = (value: unknown) => (typeof value === "string" && value ? value : null);
        await onSend(values, data, {
          visibleFrom: time(values.visibleFrom),
          visibleUntil: time(values.visibleUntil),
          // Not asked for where the list may not be read, and then it stays.
          ...(entitlements && { requiresEntitlement: time(values.requiresEntitlement) }),
        });
        onClose();
      }}
    />
  );
}

export function AddBlockDialog({ onClose }: CustomDialogProps) {
  const { config, perform, t } = usePage();
  const layout = useLayout();
  const [typeId, setTypeId] = React.useState("");
  const dialog = config.dialogs.addBlock!;
  const type = dialog.fields!.find(({ id }) => id === "type")!;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        <FormField label={t(type.label)} required>
          <NativeSelect value={typeId} onChange={(event) => setTypeId(event.target.value)}>
            <option value="" disabled />
            {layout.types.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        {typeId && (
          <BlockForm
            key={typeId}
            dialog="addBlock"
            typeId={typeId}
            columns={layout.columns}
            onClose={onClose}
            onSend={({ columnId }, data, around) =>
              perform(addEntryBlock, {
                body: {
                  ...around,
                  blockTypeId: typeId,
                  data: data ?? {},
                  ...(columnId ? { columnId: String(columnId) } : {}),
                } satisfies Body<"addEntryBlock">,
              })
            }
          />
        )}
      </ModalBody>
    </Modal>
  );
}

export function EditBlockDialog({ record, onClose }: CustomDialogProps) {
  const { config, perform } = usePage();
  const { nameOf } = useLayout();
  const { block } = record as PlacedBlock;
  const dialog = config.dialogs.editBlock!;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} values={{ name: nameOf(block) }} />
      <ModalBody scroll className="flex flex-col gap-5">
        <BlockForm
          dialog="editBlock"
          typeId={block!.blockTypeId!}
          block={block}
          onClose={onClose}
          onSend={(_values, data, around) =>
            perform(updateEntryBlock, {
              params: { blockId: block!.id! },
              body: {
                ...around,
                data: data ?? block!.data ?? {},
              } satisfies Body<"updateEntryBlock">,
            })
          }
        />
      </ModalBody>
    </Modal>
  );
}
