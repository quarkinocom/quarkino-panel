"use client";

import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { DropZone } from "@/components/ui/drop-zone";
import { StatusChip } from "@/components/ui/status-chip";
import { UploadList, type UploadListItem } from "@/components/ui/upload-list";
import { formatBytes } from "@/lib/format";
import type { FieldControlProps } from "@/lib/forms/registry";
import type { FieldIssue } from "@/lib/forms/types";
import {
  checkCount,
  checkFile,
  isServed,
  uploadPolicyOf,
  type MediaAsset,
  sizeAddress,
} from "@/lib/media/policy";

import { useFieldServices } from "./services";

/** One file on its way, or the reason it did not go. */
interface Pending {
  id: string;
  name: string;
  progress: number;
  issue?: FieldIssue;
  /** A message the server gave, already worded. */
  error?: string;
}

export interface MediaFieldProps extends FieldControlProps<MediaAsset | MediaAsset[] | null> {
  /** One asset or many. GALLERY and ALBUM are collections; IMAGE, VIDEO and FILE are not. */
  collection?: boolean;
  /** What the file picker offers first. The policy is still what decides. */
  accept?: string;
}

/**
 * Files, against the policy the field carries.
 *
 * One component for all five media types, because they differ in two booleans
 * — whether it holds one asset or many, and what the picker offers — and in
 * nothing else. Five copies of an uploader is five places for the partial-
 * failure handling to drift apart.
 *
 * `security-review`: the policy is enforced here **for feedback**, and the
 * server's rejection is still handled. A client-side check is a courtesy,
 * never a control — so a file that fails it never leaves, and a file that
 * passes it can still come back refused, with the server's own words.
 *
 * Previews render through `<img>` and never inline. An `SVG` is one of the
 * four kinds a policy may permit, and an inline SVG is a script container.
 */
export function MediaField({
  field,
  value,
  onChange,
  onBlur,
  disabled,
  collection,
  accept,
}: MediaFieldProps) {
  const t = useTranslations("forms.media");
  const locale = useLocale();
  const { upload } = useFieldServices();
  const policy = React.useMemo(() => uploadPolicyOf(field), [field]);
  const readOnly = field.readOnly === true;
  const [pending, setPending] = React.useState<Pending[]>([]);
  // A refusal about the whole choice rather than one file in it — too many,
  // or a folder. It has no file to sit beside, so it is not a row.
  const [notice, setNotice] = React.useState<FieldIssue | null>(null);
  const input = React.useRef<HTMLInputElement>(null);
  const picker = React.useRef<HTMLButtonElement>(null);

  const assets: MediaAsset[] = collection
    ? Array.isArray(value)
      ? value
      : []
    : value && !Array.isArray(value)
      ? [value]
      : [];

  const commit = (next: MediaAsset[]) => {
    onChange(collection ? next : (next[0] ?? null));
    onBlur();
  };

  // `File[]` rather than a `FileList`, because the two ways in produce
  // different things: a picker hands over a `FileList` and a drop hands over
  // whatever survived `readDroppedEntries`. Converting at each entrance leaves
  // one queue rather than two.
  const addFiles = async (chosen: File[]) => {
    if (!upload) return;

    // The count first, so an operator who picks twenty into a field that takes
    // three is told once rather than seventeen times.
    const countIssue = checkCount(assets.length, chosen.length, policy);
    setNotice(countIssue);
    if (countIssue) {
      setPending([]);
      return;
    }

    // Each file travels with its queue entry rather than being matched back
    // to it by index.
    const jobs = chosen.map((file, index) => ({
      file,
      entry: {
        id: `${file.name}-${index}-${file.size}`,
        name: file.name,
        progress: 0,
        issue: checkFile(file, policy, locale) ?? undefined,
      } satisfies Pending,
    }));
    setPending(jobs.map((job) => job.entry));

    const accepted: MediaAsset[] = [];
    await Promise.all(
      jobs.map(async ({ file, entry }) => {
        // Refused before it left. No request, no waiting, no server round trip
        // to be told what the policy already said.
        if (entry.issue) return;
        try {
          const asset = await upload(file, {
            onProgress: (fraction) =>
              setPending((current) =>
                current.map((item) =>
                  item.id === entry.id ? { ...item, progress: fraction } : item,
                ),
              ),
          });
          accepted.push(asset);
        } catch (error) {
          // Per file, never one aggregate. `ux` makes the same demand of bulk
          // actions and for the same reason: "two failed" sends the operator
          // hunting for which two.
          const message =
            error && typeof error === "object" && "message" in error
              ? String((error as { message: unknown }).message)
              : t("upload-failed");
          setPending((current) =>
            current.map((item) => (item.id === entry.id ? { ...item, error: message } : item)),
          );
        }
      }),
    );

    if (accepted.length) commit(collection ? [...assets, ...accepted] : accepted.slice(0, 1));
    // What succeeded leaves the queue; what failed stays visible with its
    // reason, because it is the only record of what happened — until the
    // operator dismisses it.
    setPending((current) => current.filter((item) => item.issue || item.error));
    if (input.current) input.current.value = "";
  };

  // The strip and the queue are one list: the files that are here, then the
  // ones on their way or refused. `UploadList` draws both.
  const items: UploadListItem[] = [
    ...assets.map(assetItem),
    ...pending.map((item) => ({
      id: `pending:${item.id}`,
      name: item.name,
      progress: item.issue || item.error ? undefined : item.progress,
      error: item.issue ? t(item.issue.key, item.issue.values) : item.error,
    })),
  ];

  const remove = (id: string) => {
    if (id.startsWith("pending:")) {
      setPending((current) => current.filter((item) => `pending:${item.id}` !== id));
      return;
    }
    commit(assets.filter((asset) => asset.id !== id));
  };

  const move = (id: string, to: number) => {
    const moving = assets.find((asset) => asset.id === id);
    if (!moving) return;
    const next = assets.filter((asset) => asset.id !== id);
    next.splice(to, 0, moving);
    commit(next);
  };

  if (readOnly) {
    // `schema-forms`' third shape, and the one that rule was written for: this
    // control is a machine for mutating, so read-only renders the *value* — the
    // strip, with nothing on it that offers a change.
    //
    // Every button is absent rather than disabled: `UploadList` draws no
    // action it was not handed. The picker goes too, which is also why this
    // sits above the missing-service branch: a read-only gallery has nothing
    // to upload, so a fork with no media endpoint can still show one.
    return assets.length > 0 ? (
      <UploadList items={assets.map(assetItem)} />
    ) : (
      <p className="text-theme-sm text-foreground-subtle">{t("none")}</p>
    );
  }

  if (!upload) {
    // A fork with no media endpoint gets a field that explains itself rather
    // than an upload button that fails.
    return <p className="text-theme-sm text-foreground-subtle">{t("no-upload-service")}</p>;
  }

  const full = policy.maxFiles !== undefined && assets.length >= policy.maxFiles;

  return (
    <div className="flex flex-col gap-3">
      <UploadList
        items={items}
        onRemove={remove}
        onMove={collection ? move : undefined}
        disabled={disabled}
        fallbackFocus={picker}
      />

      {notice && (
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip tone="danger">{t("rejected")}</StatusChip>
          <span className="text-theme-xs text-danger-strong">{t(notice.key, notice.values)}</span>
        </div>
      )}

      {/* The picker is *inside* the zone rather than beside it, and that is the
          whole accessibility argument for this arrangement: there is no file
          drag on a touch screen and none at all from a keyboard, so the drop
          surface is an enhancement and the Button is the route. One control,
          one tab stop, both ways in reaching the same `addFiles`. */}
      <DropZone
        onFiles={(files) => void addFiles(files)}
        onDirectory={() => {
          // Not "the wrong file type", which is what a folder gets told when it
          // is allowed through: `dataTransfer` reports one typeless entry of a
          // few kilobytes, and every check downstream then reports something
          // true about a thing the operator never chose.
          setPending([]);
          setNotice({ key: "file-directory" });
        }}
        disabled={disabled || full}
        label={t("drop-here")}
        activeLabel={t("drop-now")}
        disabledLabel={full ? t("limit-reached") : undefined}
        /* What the policy allows, before a file is chosen rather than after. */
        description={describePolicy(policy, t, locale)}
      >
        {/* Out of the accessibility tree rather than merely out of sight.
            It was `sr-only`, which hides it from eyes and from nobody else:
            a screen reader found an unnamed, focusable file input sitting
            beside the Button that actually drives it. Naming it would have
            left two controls doing one job; `aria-hidden` plus `tabIndex={-1}`
            leaves one, and the Button is unambiguously it. */}
        {/* form-primitive-escape: not a control — a hidden mechanism a browser
            will only open a file picker from, driven by the Button beside it.
            It has no appearance to put in a catalogue. */}
        <input
          ref={input}
          type="file"
          aria-hidden="true"
          tabIndex={-1}
          className="sr-only"
          multiple={collection}
          accept={policy.allowedMimeTypes?.join(",") ?? accept}
          disabled={disabled || full}
          onChange={(event) => {
            if (event.target.files?.length) void addFiles([...event.target.files]);
          }}
        />
        <Button
          ref={picker}
          size="sm"
          variant="outline"
          disabled={disabled || full}
          onClick={() => input.current?.click()}
        >
          {collection ? t("add-files") : t("choose-file")}
        </Button>
      </DropZone>
    </div>
  );
}

/**
 * An asset as a row. A picture only for the two kinds that are pictures, and
 * through `<img>` — `UploadList` never draws one inline, since an SVG is a
 * script container and the policy is allowed to permit one.
 */
function assetItem(asset: MediaAsset): UploadListItem {
  return {
    id: asset.id,
    name: asset.originalName,
    size: asset.sizeBytes,
    preview:
      isServed(asset) && (asset.kind === "IMAGE" || asset.kind === "SVG")
        ? (sizeAddress(asset, "thumb") ?? undefined)
        : undefined,
    kind: asset.kind,
  };
}

/** The limits, in one line, so an operator reads them before the file picker opens. */
function describePolicy(
  policy: ReturnType<typeof uploadPolicyOf>,
  t: (key: string, values?: Record<string, string | number>) => string,
  locale: string,
): string {
  const parts: string[] = [];
  if (policy.maxFiles !== undefined) parts.push(t("limit-count", { max: policy.maxFiles }));
  const bytes = policy.maxBytes;
  if (bytes !== undefined) parts.push(t("limit-size", { size: formatBytes(bytes, { locale }) }));
  if (policy.allowedExtensions?.length) {
    parts.push(t("limit-types", { types: policy.allowedExtensions.join(", ") }));
  }
  return parts.join(" · ");
}
