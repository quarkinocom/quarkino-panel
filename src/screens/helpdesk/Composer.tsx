"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { UploadList } from "@/components/ui/upload-list";
import { useToast } from "@/components/ui/toast";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { usePublishedHeight } from "@/hooks/usePublishedHeight";
import { isAppError } from "@/lib/api/app-error";
import {
  listHelpdeskCannedReplies,
  postHelpdeskConversationMessage,
  uploadHelpdeskConversationAttachment,
} from "@/lib/api/generated/quarkino-operations";
import { useApi } from "@/lib/api/react/hooks";
import { useStepUpRun } from "@/lib/api/react/step-up";
import type { Answer } from "@/lib/api/shapes";
import { cn } from "@/lib/cn";
import { PageIcon } from "@/lib/pages/icons";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

import { CannedPicker, cannedText } from "./CannedPicker";
import { MOST_FILES, type Opened, type Reply } from "./desk";
import { changeDraft, draftOf, EMPTY_DRAFT, useDraft, type Visibility } from "./drafts";

const ACCEPTED = "image/jpeg,image/png,image/webp,application/pdf";
const LONGEST = 10_000;

/**
 * Writes to the customer, or a note to colleagues: told apart by the tab, the ground,
 * the border and the button, since a note that went to a customer cannot be taken back.
 *
 * `readTo` is the last message on the screen. The server holds back a reply written
 * before somebody else's newer one; it is then sent anyway or changed, as the operator
 * decides, and never by itself.
 */
export function Composer({
  opened,
  readTo,
  onTyping,
}: {
  opened: Opened;
  readTo: number;
  /** Something was typed, into which of the two; or nothing is being typed any more. */
  onTyping?: (target: "reply" | "note" | null) => void;
}) {
  const { conversation, requester } = opened;
  const id = conversation.id;
  const { offered, perform, reading } = usePage();
  const { words } = reading;
  const api = useApi();
  const withStepUp = useStepUpRun();
  const toast = useToast();
  const draft = useDraft(id);
  const [sending, setSending] = React.useState(false);
  const [failure, setFailure] = React.useState<string | null>(null);
  const [picking, setPicking] = React.useState(false);
  const box = React.useRef<HTMLTextAreaElement>(null);
  const files = React.useRef<HTMLInputElement>(null);
  const attach = React.useRef<HTMLButtonElement>(null);
  /** The last thing sent and its id: the same thing again is the same message, not a second. */
  const attempt = React.useRef<{ said: string; clientMessageId: string } | null>(null);

  const note = draft.visibility === "INTERNAL";
  const taken = draft.files.filter((file) => file.id);
  const travelling = draft.files.some((file) => !file.id && !file.error);
  const full = draft.files.filter((file) => !file.error).length >= MOST_FILES;

  const upload = async (list: FileList) => {
    const room = MOST_FILES - draftOf(id).files.filter((file) => !file.error).length;
    const chosen = [...list].slice(0, Math.max(0, room));
    if (chosen.length < list.length)
      toast({ title: words("files-most", { count: MOST_FILES }), variant: "warning" });
    await Promise.all(
      chosen.map(async (file) => {
        const key = crypto.randomUUID();
        const settle = (change: object) =>
          changeDraft(id, (now) => ({
            ...now,
            files: now.files.map((one) => (one.key === key ? { ...one, ...change } : one)),
          }));
        changeDraft(id, (now) => ({
          ...now,
          files: [...now.files, { key, name: file.name, size: file.size }],
        }));
        const body = new FormData();
        body.append("file", file);
        try {
          const answer = await withStepUp(() =>
            api.request<Answer<"uploadHelpdeskConversationAttachment">>({
              method: uploadHelpdeskConversationAttachment.method,
              path: fillPath(uploadHelpdeskConversationAttachment.path, { id }),
              body,
            }),
          );
          settle({
            id: answer.id,
            name: answer.name,
            size: answer.size,
            pending: answer.state === "pending",
          });
        } catch (error) {
          settle({ error: isAppError(error) ? error.message : words("file-not-sent") });
        }
      }),
    );
  };

  const send = async (force = false) => {
    const now = draftOf(id);
    const said = {
      body: now.text.trim(),
      visibility: now.visibility,
      ...(now.cannedReplyId && { cannedReplyId: now.cannedReplyId }),
      ...(taken.length > 0 && { attachmentIds: taken.map((file) => file.id!) }),
    };
    const same = JSON.stringify(said);
    if (attempt.current?.said !== same)
      attempt.current = { said: same, clientMessageId: crypto.randomUUID() };
    const { clientMessageId } = attempt.current;
    const body: Reply = {
      ...said,
      clientMessageId,
      basedOnSeq: readTo,
      ...(force && { force: true }),
    };
    setSending(true);
    setFailure(null);
    changeDraft(id, (one) => ({ ...one, held: undefined }));
    onTyping?.(null);
    try {
      await perform(postHelpdeskConversationMessage, {
        params: { id },
        body,
        idempotencyKey: clientMessageId,
      });
      attempt.current = null;
      changeDraft(id, () => ({ ...EMPTY_DRAFT, visibility: now.visibility }));
      toast({ title: words(note ? "note-added" : "reply-sent"), variant: "success" });
    } catch (error) {
      if (!isAppError(error)) throw error;
      if (error.key === "helpdesk.stale_reply")
        changeDraft(id, (one) => ({ ...one, held: { why: "stale", message: error.message } }));
      else if (error.key === "helpdesk.attachment_not_usable")
        changeDraft(id, (one) => ({
          ...one,
          files: [],
          held: { why: "files", message: error.message },
        }));
      else setFailure(error.message);
    } finally {
      setSending(false);
      box.current?.focus();
    }
  };

  // Nothing focused, and no toast, is left behind it there.
  const phone = useIsMobile();
  const publishHeight = usePublishedHeight("--save-bar-height");
  const stale = draft.held?.why === "stale";
  return (
    <form
      ref={phone ? publishHeight : undefined}
      aria-label={words(note ? "write-note" : "write-reply")}
      className={cn(
        "rounded-surface flex shrink-0 flex-col gap-3 border p-3",
        // On a phone the page is the conversation, and the reply stays under the thumb.
        "max-md:save-bar max-md:z-raised max-md:shadow-theme-lg",
        note ? "border-warning-strong bg-warning-subtle" : "border-border-strong bg-surface",
      )}
      onSubmit={(event) => {
        event.preventDefault();
        if (!sending && !travelling && draft.text.trim()) void send();
      }}
    >
      {draft.held && (
        <div role="alert">
          <Note tone={stale ? "warning" : "danger"}>
            <strong className="block">{words("not-sent")}</strong>
            {draft.held.message}
          </Note>
        </div>
      )}
      <ToggleGroup
        type="single"
        size="sm"
        value={draft.visibility}
        aria-label={words("write-as")}
        onValueChange={(next) => {
          if (next) changeDraft(id, (now) => ({ ...now, visibility: next as Visibility }));
        }}
      >
        <ToggleGroupItem value="PUBLIC" icon={<PageIcon name="send" />}>
          {words("to-customer")}
        </ToggleGroupItem>
        <ToggleGroupItem value="INTERNAL" icon={<PageIcon name="lock" />}>
          {words("internal-note")}
        </ToggleGroupItem>
      </ToggleGroup>
      <Textarea
        ref={box}
        autoGrow
        rows={3}
        maxRows={10}
        dir="auto"
        maxLength={LONGEST}
        value={draft.text}
        aria-label={words(note ? "internal-note" : "to-customer")}
        placeholder={words(note ? "note-placeholder" : "reply-placeholder")}
        onChange={({ target }) => {
          const text = target.value;
          // A slash first thing asks for a canned reply, as the placeholder says.
          if (text === "/" && draft.text === "" && offered(listHelpdeskCannedReplies))
            return setPicking(true);
          changeDraft(id, (now) => ({
            ...now,
            text,
            cannedReplyId: text === "" ? undefined : now.cannedReplyId,
          }));
          onTyping?.(text === "" ? null : note ? "note" : "reply");
        }}
        onBlur={() => onTyping?.(null)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
      />
      {draft.files.length > 0 && (
        <UploadList
          items={draft.files.map((file) => ({
            id: file.key,
            name: file.pending ? words("file-being-checked", { name: file.name }) : file.name,
            size: file.size,
            error: file.error,
            ...(!file.id && !file.error && { progress: 0 }),
          }))}
          fallbackFocus={attach}
          onRemove={(key) =>
            changeDraft(id, (now) => ({
              ...now,
              files: now.files.filter((file) => file.key !== key),
            }))
          }
        />
      )}
      {failure && (
        <p role="alert" className="text-theme-sm text-danger-strong">
          {failure}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {offered(uploadHelpdeskConversationAttachment) && (
          <>
            {/* form-primitive-escape: not a control — a hidden mechanism a browser
                will only open a file picker from, driven by the Button beside it. */}
            <input
              ref={files}
              type="file"
              multiple
              className="sr-only"
              aria-hidden="true"
              tabIndex={-1}
              accept={ACCEPTED}
              onChange={({ target }) => {
                if (target.files?.length) void upload(target.files);
                target.value = "";
              }}
            />
            <Button
              ref={attach}
              type="button"
              size="sm"
              variant="outline"
              disabled={full}
              title={words("attach-what")}
              startIcon={<PageIcon name="paperclip" />}
              onClick={() => files.current?.click()}
            >
              {words("attach")}
            </Button>
          </>
        )}
        {offered(listHelpdeskCannedReplies) && (
          <CannedPicker
            open={picking}
            onOpenChange={setPicking}
            onPick={(reply) => {
              const text = cannedText(reply, requester.locale);
              changeDraft(id, (now) => ({
                ...now,
                text: now.text.trim() ? `${now.text.trimEnd()}\n${text}` : text,
                cannedReplyId: reply.id,
              }));
              box.current?.focus();
            }}
          />
        )}
        <p className="text-theme-xs text-foreground-muted min-w-40 flex-1">
          {stale
            ? words("read-then-decide")
            : words(
                note
                  ? draft.files.length > 0
                    ? "note-files-hint"
                    : "note-hint"
                  : draft.files.length > 0
                    ? "reply-files-hint"
                    : "reply-hint",
              )}
        </p>
        {stale ? (
          <>
            <Button
              type="button"
              variant="outline"
              disabled={sending}
              onClick={() => void send(true)}
            >
              {words("send-anyway")}
            </Button>
            <Button
              type="button"
              onClick={() => {
                changeDraft(id, (now) => ({ ...now, held: undefined }));
                box.current?.focus();
              }}
            >
              {words("edit-reply")}
            </Button>
          </>
        ) : (
          <Button
            type="submit"
            variant={note ? "outline" : "primary"}
            className={note ? "border-warning-strong text-warning-strong" : undefined}
            loading={sending}
            disabled={travelling || !draft.text.trim()}
          >
            {words(note ? "add-note" : "send-reply")}
          </Button>
        )}
      </div>
    </form>
  );
}
