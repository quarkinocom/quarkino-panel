"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { SearchInput } from "@/components/ui/search-input";
import { SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { setMediaPoster } from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery, pageCount } from "@/lib/api/list-query";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps, RowSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { PageIcon } from "@/lib/pages/icons";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";
import { useRows } from "@/lib/pages/PageTable";

import { addressOf, pictures, scanOf, signOf, sizeOf, pictureOf, type Asset } from "./media";

/** A picture of the library, for a video to show before it plays. */
export function PosterDialog({ record, onClose }: CustomDialogProps) {
  const { config, perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const video = record as Asset;
  const [typed, setTyped] = React.useState("");
  const [query, setQuery] = React.useState(() => emptyListQuery(8));
  const [chosen, setChosen] = React.useState(video.poster?.id ?? "");
  const [failure, setFailure] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const { result, error, isFetching, refetch } = useRows(pictures as RowSource<unknown>, query);
  const dialog = config.dialogs.poster!;
  const pages = result ? pageCount(result.total, result.pageSize) : 0;

  const save = async (posterAssetId: string | null, said: string) => {
    setSaving(true);
    setFailure(null);
    try {
      await perform(setMediaPoster, {
        params: { id: video.id },
        body: { posterAssetId } satisfies Body<"setMediaPoster">,
      });
      toast({ title: said, variant: "success" });
      onClose();
    } catch (refused) {
      setFailure(isAppError(refused) ? refused.message : tPages("not-saved-body"));
    } finally {
      setSaving(false);
    }
  };

  const body = () => {
    if (!result) {
      return error ? (
        <ReadFailure error={error} onRetry={() => void refetch()} />
      ) : (
        <SkeletonText lines={4} />
      );
    }
    if (result.items.length === 0) {
      return <p className="text-theme-sm text-foreground-muted">{words("no-pictures")}</p>;
    }
    return (
      <RadioGroup
        aria-label={words("pictures")}
        value={chosen}
        onValueChange={setChosen}
        disabled={saving}
        className="grid grid-cols-2 gap-3"
      >
        {(result.items as Asset[]).map((picture) => (
          <RadioGroupItem
            key={picture.id}
            value={picture.id}
            appearance="card"
            aria-label={picture.originalName}
            // A visitor is shown the poster, so a picture nobody is served cannot be one.
            disabled={addressOf(picture) === null}
          >
            <span className="flex min-w-0 flex-col gap-2">
              {addressOf(picture) === null ? (
                <span className="bg-surface-sunken text-foreground-muted rounded-item grid h-24 w-full place-items-center">
                  <PageIcon name={signOf(picture.kind)} className="size-6" />
                </span>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- the backend's own address
                <img
                  src={pictureOf(picture, "card") ?? undefined}
                  alt=""
                  loading="lazy"
                  className="bg-surface-sunken rounded-item h-24 w-full object-cover"
                />
              )}
              <span dir="auto" className="text-theme-sm text-foreground truncate">
                {picture.originalName}
              </span>
              <span dir="ltr" className="text-theme-xs text-foreground-muted text-start">
                {sizeOf(picture, reading)}
              </span>
              {picture.isPrivate ? (
                <span className="text-theme-xs text-foreground-muted">{words("private")}</span>
              ) : (
                addressOf(picture) === null && (
                  <span className="text-theme-xs text-foreground-muted">
                    {scanOf(picture, reading)?.label}
                  </span>
                )
              )}
            </span>
          </RadioGroupItem>
        ))}
      </RadioGroup>
    );
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-4">
        {failure !== null && (
          <div role="alert">
            <Alert variant="danger" title={tPages("not-saved")} message={failure} />
          </div>
        )}
        <SearchInput
          aria-label={words("find-picture")}
          placeholder={words("find-picture")}
          value={typed}
          onValueChange={setTyped}
          onSearch={(search) => setQuery((current) => ({ ...current, search, page: 1 }))}
          loading={isFetching}
        />
        {body()}
        {pages > 1 && (
          <Pagination
            page={query.page}
            pageCount={pages}
            onPageChange={(page) => setQuery((current) => ({ ...current, page }))}
          />
        )}
      </ModalBody>
      <ModalFooter>
        {video.poster && (
          <Button
            type="button"
            variant="ghost"
            disabled={saving}
            onClick={() => void save(null, words("poster-removed"))}
          >
            {words("remove-poster")}
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          {tPages("cancel")}
        </Button>
        <Button
          type="button"
          disabled={!chosen || chosen === video.poster?.id || saving}
          loading={saving}
          onClick={() => void save(chosen, t(dialog.toast!))}
        >
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
