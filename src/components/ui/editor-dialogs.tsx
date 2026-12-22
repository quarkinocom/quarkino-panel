"use client";

import { ImageUp } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import type { EditorImage } from "@/components/ui/editor";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/ui/modal";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { isSafeUrl } from "@/lib/html/sanitize";

/**
 * The two questions the editor asks in a dialog: where a link goes, and which
 * picture to put in.
 *
 * Both are forms inside a form — the editor usually sits in one — and a
 * portal does not change that for React: a submit inside the dialog bubbles
 * up the component tree to the page's form and saves the page. So each stops
 * its own submit where it starts.
 */
function stop(event: React.FormEvent, then: () => void) {
  event.preventDefault();
  event.stopPropagation();
  then();
}

/* ---- The link ---------------------------------------------------------- */

export interface LinkDialogProps {
  open: boolean;
  /** The address the selection already links to, when it does. */
  initial: string;
  /** Whether there is selected text to link; with none, the text is asked for too. */
  hasSelection: boolean;
  onClose: () => void;
  onApply: (link: { href: string; text?: string }) => void;
  onRemove: () => void;
}

/**
 * Where a link goes, asked in the panel's own dialog rather than
 * `window.prompt` — which the browser draws in its own language, with its own
 * buttons, and which a screen reader announces as an alert.
 *
 * The scheme is checked by the same rule the sanitiser applies, so an address
 * the stored value would lose is refused here, where it can still be fixed.
 * A placeholder such as `{{link}}` has no scheme and passes, because a
 * template fills it in later.
 */
export function LinkDialog({
  open,
  initial,
  hasSelection,
  onClose,
  onApply,
  onRemove,
}: LinkDialogProps) {
  const t = useTranslations("editor");
  const [href, setHref] = React.useState(initial);
  const [text, setText] = React.useState("");
  const [problem, setProblem] = React.useState<string | null>(null);

  const apply = () => {
    const address = href.trim();
    if (!address) return setProblem(t("link-required"));
    if (!isSafeUrl(address)) return setProblem(t("link-unsafe"));
    if (!hasSelection && !text.trim()) return setProblem(null);
    onApply({ href: address, ...(hasSelection ? {} : { text: text.trim() }) });
  };

  return (
    <Modal isOpen={open} onClose={onClose} layout="sections">
      <form noValidate className="contents" onSubmit={(event) => stop(event, apply)}>
        <ModalHeader title={initial ? t("link-edit") : t("link-add")} />
        <ModalBody className="flex flex-col gap-4">
          <FormField
            label={t("link-address")}
            description={t("link-help")}
            error={problem}
            required
          >
            <Input
              value={href}
              onChange={(event) => {
                setHref(event.target.value);
                setProblem(null);
              }}
              dir="ltr"
              inputMode="url"
              spellCheck={false}
              autoComplete="off"
              autoFocus
            />
          </FormField>
          {!hasSelection && (
            <FormField label={t("link-text")} required>
              <Input value={text} onChange={(event) => setText(event.target.value)} />
            </FormField>
          )}
        </ModalBody>
        <ModalFooter>
          {initial && (
            <Button type="button" variant="outline" size="sm" onClick={onRemove}>
              {t("link-remove")}
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button type="submit" size="sm" disabled={!hasSelection && !text.trim()}>
            {t("link-apply")}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

/* ---- The picture ------------------------------------------------------- */

export interface ImageDialogProps {
  open: boolean;
  onClose: () => void;
  onInsert: (image: { src: string; alt: string; width?: number; height?: number }) => void;
  onSearch?: (args: { query: string; signal: AbortSignal }) => Promise<EditorImage[]>;
  onUpload?: (file: File) => Promise<string>;
}

/** How long a typed search waits for the next keystroke before it asks. */
const SETTLE_MS = 250;

type Found = { state: "loading" } | { state: "failed" } | { state: "done"; images: EditorImage[] };

/**
 * A picture for the document: one already in the library, or a new file.
 *
 * The library comes first because that is where the pictures a site already
 * owns are — and a picture chosen from it is the one the store serves, so the
 * document points at the same file the library manages rather than at a copy
 * somebody downloaded and uploaded again.
 *
 * **The alternative text is asked for here**, prefilled from the description
 * the library already holds. A picture put into prose without one is a
 * picture a screen reader announces by its file name.
 */
export function ImageDialog({ open, onClose, onInsert, onSearch, onUpload }: ImageDialogProps) {
  const t = useTranslations("editor");
  const [query, setQuery] = React.useState("");
  const [asked, setAsked] = React.useState("");
  const [found, setFound] = React.useState<Found>({ state: "loading" });
  const [attempt, setAttempt] = React.useState(0);
  const [chosen, setChosen] = React.useState<EditorImage | null>(null);
  const [alt, setAlt] = React.useState("");
  const [uploading, setUploading] = React.useState(false);
  const [uploadFailed, setUploadFailed] = React.useState(false);
  const file = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    const timer = setTimeout(() => setAsked(query.trim()), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  React.useEffect(() => {
    if (!open || !onSearch) return;
    const controller = new AbortController();
    // Said as loading again for a new question, so an old grid is never
    // mistaken for the answer to it.
    queueMicrotask(() => {
      if (!controller.signal.aborted) setFound({ state: "loading" });
    });
    onSearch({ query: asked, signal: controller.signal }).then(
      (images) => {
        if (!controller.signal.aborted) setFound({ state: "done", images });
      },
      () => {
        if (!controller.signal.aborted) setFound({ state: "failed" });
      },
    );
    return () => controller.abort();
  }, [open, onSearch, asked, attempt]);

  const choose = (image: EditorImage) => {
    setChosen(image);
    setAlt(image.alt ?? "");
  };

  const upload = async () => {
    const picked = file.current?.files?.[0];
    if (!picked || !onUpload) return;
    setUploading(true);
    setUploadFailed(false);
    try {
      const src = await onUpload(picked);
      choose({ id: src, src, name: picked.name });
    } catch {
      setUploadFailed(true);
    } finally {
      setUploading(false);
      if (file.current) file.current.value = "";
    }
  };

  const insert = () => {
    if (!chosen) return;
    onInsert({
      src: chosen.src,
      alt: alt.trim(),
      ...(chosen.width ? { width: chosen.width } : {}),
      ...(chosen.height ? { height: chosen.height } : {}),
    });
  };

  return (
    <Modal isOpen={open} onClose={onClose} layout="sections" size="lg">
      <form noValidate className="contents" onSubmit={(event) => stop(event, insert)}>
        <ModalHeader title={t("image-title")} description={t("image-description")} />
        <ModalBody scroll className="flex flex-col gap-4">
          {onSearch && (
            <>
              <FormField label={t("image-search")}>
                <SearchInput value={query} onValueChange={setQuery} onSearch={setAsked} />
              </FormField>
              <ImageGrid
                found={found}
                chosen={chosen?.id ?? null}
                onChoose={choose}
                onRetry={() => setAttempt((n) => n + 1)}
              />
            </>
          )}
          {onUpload && (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                startIcon={<ImageUp aria-hidden="true" />}
                loading={uploading}
                onClick={() => file.current?.click()}
              >
                {t("image-upload")}
              </Button>
              {uploadFailed && (
                <p role="alert" className="text-theme-sm text-danger-strong">
                  {t("image-upload-failed")}
                </p>
              )}
              <input
                ref={file}
                type="file"
                accept="image/*"
                aria-hidden="true"
                tabIndex={-1}
                className="sr-only"
                onChange={() => void upload()}
              />
            </div>
          )}
          {chosen && (
            <div className="border-border bg-surface-sunken rounded-control flex items-start gap-3 border p-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- the store's own address, any origin it serves from */}
              <img
                src={chosen.thumbnail ?? chosen.src}
                alt=""
                className="rounded-mark size-16 shrink-0 object-cover"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <p className="text-theme-sm text-foreground truncate" dir="auto">
                  {chosen.name}
                </p>
                <FormField label={t("image-alt")} description={t("image-alt-help")}>
                  <Input value={alt} onChange={(event) => setAlt(event.target.value)} dir="auto" />
                </FormField>
              </div>
            </div>
          )}
        </ModalBody>
        <ModalFooter>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button type="submit" size="sm" disabled={!chosen}>
            {t("image-insert")}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

function ImageGrid({
  found,
  chosen,
  onChoose,
  onRetry,
}: {
  found: Found;
  chosen: string | null;
  onChoose: (image: EditorImage) => void;
  onRetry: () => void;
}) {
  const t = useTranslations("editor");
  if (found.state === "loading") {
    return (
      <div aria-busy="true" className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="rounded-control aspect-square w-full" />
        ))}
      </div>
    );
  }
  if (found.state === "failed") {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3">
        <p className="text-theme-sm text-danger-strong">{t("image-search-failed")}</p>
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          {t("retry")}
        </Button>
      </div>
    );
  }
  if (found.images.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{t("image-none")}</p>;
  }
  return (
    <ul aria-label={t("image-library")} className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {found.images.map((image) => {
        const on = image.id === chosen;
        return (
          <li key={image.id}>
            <button
              type="button"
              aria-pressed={on}
              onClick={() => onChoose(image)}
              className={cn(
                "rounded-control focus-visible:outline-ring flex w-full flex-col gap-1 overflow-hidden border p-1 text-start focus-visible:outline-2 focus-visible:outline-offset-2",
                on ? "border-primary bg-primary-subtle" : "border-border hover:bg-surface-raised",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- the store's own address, any origin it serves from */}
              <img
                src={image.thumbnail ?? image.src}
                alt=""
                loading="lazy"
                className="rounded-mark aspect-square w-full object-cover"
              />
              <span className="text-theme-xs text-foreground truncate" dir="auto">
                {image.name}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
