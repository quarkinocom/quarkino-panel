"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { FormField } from "@/components/ui/form-field";
import { Modal, ModalBody, ModalFooter, ModalHeader, ModalMedallion } from "@/components/ui/modal";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { SkeletonText } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import {
  acceptAssistAction,
  discardAssistSuggestion,
  listAssistActions,
  publishEntry,
  runAssistAction,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps, RecordSource } from "@/lib/pages/binding";
import { PageIcon } from "@/lib/pages/icons";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import type { TypeField } from "./content";
import type { Entry } from "./entries";

type AssistAction = NonNullable<Answer<"listAssistActions">["actions"]>[number];
type Suggestion = NonNullable<Answer<"runAssistAction">["suggestion"]>;

const NO_ACTIONS: AssistAction[] = [];
const ACTIONS: RecordSource<AssistAction[]> = {
  operation: listAssistActions,
  pick: ({ actions }: Answer<"listAssistActions">) => actions ?? NO_ACTIONS,
};

/** What the assistant writes beside a type's own fields. */
const EVERY_ENTRY = ["seo", "terms"];

/** The ones that write something this entry has a place for. */
export const actionsFor = (actions: readonly AssistAction[], fields: readonly TypeField[]) =>
  actions.filter(
    ({ outputField = "" }) =>
      EVERY_ENTRY.includes(outputField) || fields.some(({ key }) => key === outputField),
  );

interface Asked {
  entry: Pick<Entry, "id" | "status">;
  action: AssistAction;
}

/** What the assistant can do for this entry, each called what the server calls it. */
export function AssistActions({
  entry,
  fields,
  held,
}: {
  entry: Entry;
  fields: readonly TypeField[];
  /** The form has changes that are not saved, and accepting would leave them behind. */
  held: boolean;
}) {
  const { offered, reading, tools } = usePage();
  const { words } = reading;
  const may = offered(listAssistActions) && offered(runAssistAction);
  const { record } = useRecord(may ? ACTIONS : undefined);
  const actions = actionsFor(record ?? NO_ACTIONS, fields);
  // Switched off here, or nothing for this type: the form is whole without it.
  if (actions.length === 0) return null;
  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <div role="group" aria-label={words("assist")} className="flex flex-wrap gap-2">
          {actions.map((action) => (
            <Button
              key={action.key}
              type="button"
              size="sm"
              variant="outline"
              disabled={held}
              onClick={() => tools.open("assist", { entry, action } satisfies Asked, action.label)}
            >
              <PageIcon name="sparkles" className="size-4" />
              {action.label}
            </Button>
          ))}
        </div>
        {held && (
          <p className="text-theme-xs text-foreground-muted">{words("assist-saved-first")}</p>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * One suggestion, read and edited before it is kept. Accepting one on a published
 * entry takes the page off the site until the text is reviewed, so the button says
 * it; whoever may not take it off is given the text to copy.
 */
export function AssistDialog({ record, onClose }: CustomDialogProps) {
  const { config, offered, perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const { entry, action } = record as Asked;
  const [suggestion, setSuggestion] = React.useState<Suggestion>();
  const [picked, setPicked] = React.useState(0);
  const [value, setValue] = React.useState("");
  const [failure, setFailure] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<"asking" | "accepting" | "discarding" | null>("asking");
  const dialog = config.dialogs.assist!;
  const field = (id: string) => dialog.fields!.find((one) => one.id === id)!;
  const live = entry.status === "PUBLISHED";
  const may = offered(acceptAssistAction) && (!live || offered(publishEntry));
  const texts = suggestion?.suggestions ?? [];

  const said = (error: unknown) =>
    setFailure(isAppError(error) ? error.message : tPages("not-saved-body"));

  const ask = async () => {
    setBusy("asking");
    setFailure(null);
    try {
      const answer = (await perform(runAssistAction, {
        params: { action: action.key! },
        body: { entryId: entry.id! } satisfies Body<"runAssistAction">,
      })) as Answer<"runAssistAction">;
      setSuggestion(answer.suggestion ?? {});
      setPicked(0);
      setValue(answer.suggestion?.suggestions?.[0] ?? "");
    } catch (error) {
      said(error);
    } finally {
      setBusy(null);
    }
  };
  // Asked once for each opening: every answer is paid for.
  const asked = React.useRef(false);
  const first = React.useEffectEvent(() => void ask());
  React.useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    first();
  }, []);

  const accept = async () => {
    setBusy("accepting");
    setFailure(null);
    try {
      const answer = (await perform(acceptAssistAction, {
        params: { action: action.key! },
        body: {
          entryId: entry.id!,
          value,
          suggestion: texts[picked],
          ...(suggestion?.usageId && { usageId: suggestion.usageId }),
        } satisfies Body<"acceptAssistAction">,
      })) as Answer<"acceptAssistAction">;
      toast({
        title: answer.accepted?.unpublished ? t(dialog.toast!) : words("assist-saved"),
        variant: "success",
      });
      onClose();
    } catch (error) {
      said(error);
      setBusy(null);
    }
  };

  const discard = async (usageId: string) => {
    setBusy("discarding");
    setFailure(null);
    try {
      await perform(discardAssistSuggestion, {
        body: { usageId } satisfies Body<"discardAssistSuggestion">,
      });
      toast({ title: words("assist-discarded"), variant: "success" });
      onClose();
    } catch (error) {
      said(error);
      setBusy(null);
    }
  };

  const usageId = suggestion?.usageId;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <ModalHeader
        medallion={
          <ModalMedallion tone="primary">
            <PageIcon name="sparkles" className="size-6" />
          </ModalMedallion>
        }
        title={action.label ?? t(dialog.title)}
        description={action.description ?? (dialog.body && t(dialog.body))}
      />
      <ModalBody scroll className="flex flex-col gap-5">
        {failure !== null && (
          <div role="alert">
            <Alert variant="danger" title={tPages("not-saved")} message={failure} />
          </div>
        )}
        {live &&
          (may ? (
            <Note tone="warning">{t(dialog.callout!.body)}</Note>
          ) : (
            <Note tone="danger">{words("assist-no-publish")}</Note>
          ))}
        {busy === "asking" ? (
          <SkeletonText lines={4} />
        ) : (
          suggestion &&
          (texts.length === 0 ? (
            <p className="text-theme-sm text-foreground-muted">{words("assist-none")}</p>
          ) : (
            <>
              {texts.length > 1 && (
                <RadioGroup
                  aria-label={t(field("pick").label)}
                  value={String(picked)}
                  onValueChange={(next) => {
                    setPicked(Number(next));
                    setValue(texts[Number(next)] ?? "");
                  }}
                  disabled={busy !== null}
                  className="flex flex-col gap-3"
                >
                  {texts.map((text, index) => (
                    <RadioGroupItem
                      key={index}
                      value={String(index)}
                      appearance="card"
                      aria-label={text}
                    >
                      <span dir="auto" className="text-theme-sm text-foreground">
                        {text}
                      </span>
                    </RadioGroupItem>
                  ))}
                </RadioGroup>
              )}
              <FormField
                label={t(field("value").label)}
                description={may ? t(field("value").help!) : undefined}
              >
                <Textarea
                  dir="auto"
                  rows={5}
                  value={value}
                  readOnly={!may}
                  disabled={busy !== null}
                  onChange={(event) => setValue(event.target.value)}
                />
              </FormField>
            </>
          ))
        )}
      </ModalBody>
      <ModalFooter>
        {usageId && texts.length > 0 && offered(discardAssistSuggestion) && (
          <Button
            type="button"
            variant="ghost"
            disabled={busy !== null}
            loading={busy === "discarding"}
            onClick={() => void discard(usageId)}
          >
            {words("assist-discard")}
          </Button>
        )}
        <Button type="button" variant="outline" disabled={busy !== null} onClick={() => void ask()}>
          {words("assist-again")}
        </Button>
        {texts.length > 0 &&
          (may ? (
            <Button
              type="button"
              disabled={busy !== null || value.trim() === ""}
              loading={busy === "accepting"}
              onClick={() => void accept()}
            >
              {live ? t(dialog.confirm.label) : words("assist-accept")}
            </Button>
          ) : (
            <CopyButton value={value} copiedLabel={words("copied")}>
              {words("assist-copy")}
            </CopyButton>
          ))}
      </ModalFooter>
    </Modal>
  );
}
