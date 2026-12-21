"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxFetcher } from "@/components/ui/combobox";
import { FormField } from "@/components/ui/form-field";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { SortableList } from "@/components/ui/sortable-list";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { listMedia, setProductOptionImages } from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import { useApi } from "@/lib/api/react/hooks";
import { useUnsavedWork } from "@/lib/api/react/unsaved-work";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import type { OptionPictures } from "./stock";

type Asset = Answer<"listMedia">["assets"][number];

/** The contract takes no more for one value. */
const MOST = 20;

/** The pictures of one value, in order. Saving replaces the whole list. */
export function OptionPicturesDialog({ record, onClose }: CustomDialogProps) {
  const { option, value, images } = record as OptionPictures;
  const { config, offered, perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const api = useApi();
  const [chosen, setChosen] = React.useState(() =>
    images.map(({ id, originalName }) => ({ id, name: originalName })),
  );
  const [changed, setChanged] = React.useState(false);
  const [failure, setFailure] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const found = React.useRef(new Map<string, string>());
  useUnsavedWork(changed);

  const dialog = config.dialogs.optionImages!;
  const change = (next: typeof chosen) => {
    setChosen(next);
    setChanged(true);
  };

  const fetcher: ComboboxFetcher = async ({ query, limit, signal }) => {
    const typed = query.trim();
    const { items } = await api.list<Asset>(
      listMedia.path,
      listMedia.list,
      { ...emptyListQuery(limit), filters: { kind: "IMAGE" }, ...(typed ? { search: typed } : {}) },
      signal,
    );
    for (const { id, originalName } of items) found.current.set(id, originalName);
    return items.map(({ id, originalName }) => ({ value: id, label: originalName }));
  };

  const save = async () => {
    setSaving(true);
    setFailure(null);
    try {
      await perform(setProductOptionImages, {
        body: {
          option,
          value,
          assetIds: chosen.map(({ id }) => id),
        } satisfies Body<"setProductOptionImages">,
      });
      toast({ title: t(dialog.toast!), variant: "success" });
      onClose();
    } catch (error) {
      setFailure(isAppError(error) ? error.message : tPages("not-saved-body"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections" size="lg">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        {failure !== null && (
          <div role="alert">
            <Alert variant="danger" title={tPages("not-saved")} message={failure} />
          </div>
        )}
        <p className="text-foreground font-medium">
          <bdi>{words("option-value", { option, value })}</bdi>
        </p>
        {chosen.length > 0 ? (
          <SortableList
            items={chosen.map(({ id, name }) => ({
              id,
              name,
              content: (
                <span className="flex min-w-0 flex-1 items-center justify-between gap-3">
                  <bdi className="min-w-0 truncate">{name}</bdi>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={saving}
                    aria-label={words("remove-picture", { name })}
                    onClick={() => change(chosen.filter((one) => one.id !== id))}
                  >
                    {words("remove")}
                  </Button>
                </span>
              ),
            }))}
            onReorder={(ids) =>
              change(ids.flatMap((id) => chosen.find((one) => one.id === id) ?? []))
            }
          />
        ) : (
          <p className="text-theme-sm text-foreground-muted">{words("no-pictures")}</p>
        )}
        {offered(listMedia) &&
          (chosen.length < MOST ? (
            <FormField label={words("add-picture")}>
              <Combobox
                value={null}
                fetcher={fetcher}
                disabled={saving}
                onValueChange={(id) => {
                  if (!id || chosen.some((one) => one.id === id)) return;
                  change([...chosen, { id, name: found.current.get(id) ?? id }]);
                }}
              />
            </FormField>
          ) : (
            <p className="text-theme-sm text-foreground-muted">{words("picture-limit")}</p>
          ))}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          {tPages("cancel")}
        </Button>
        <Button type="button" loading={saving} disabled={!changed} onClick={() => void save()}>
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
