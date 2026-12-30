"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { NativeSelect } from "@/components/ui/native-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { SkeletonText } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { isAppError, type AppError } from "@/lib/api/app-error";
import {
  assignHelpdeskConversation,
  transferHelpdeskChat,
} from "@/lib/api/generated/quarkino-operations";
import { useSession } from "@/lib/api/react/SessionProvider";
import type { Answer, Body } from "@/lib/api/shapes";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { awayReason, headlineOf, LEADS, nameOf, type Opened, type Operator } from "./desk";
import { useAgent, useOperators, useTeams } from "./desk-reads";
import { useSettled } from "./useConversationActs";

const OVERSEES = "helpdesk:oversee";
const LONGEST_NOTE = 2_000;

function Colleague({ one, off, why }: { one: Operator; off: boolean; why: string | null }) {
  const { reading } = usePage();
  const { words, locale } = reading;
  const online = one.status === "ONLINE" && one.present;
  return (
    <RadioGroupItem value={one.id} appearance="card" disabled={off}>
      <span className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden="true"
          className={cn(
            "size-2 shrink-0 rounded-full",
            online ? "bg-success" : one.status === "AWAY" ? "bg-warning" : "bg-foreground-subtle",
          )}
        />
        <span className="min-w-0 flex-1">
          <bdi className="text-theme-sm block truncate font-medium">{nameOf(one) || one.id}</bdi>{" "}
          <span className="text-theme-xs text-foreground-muted block">
            {why ? words(why) : words(online ? "is-online" : "is-away")}
            {" · "}
            {words(`limit-${one.chat.limitSource}`)}
          </span>
        </span>{" "}
        <span className="text-theme-xs text-foreground-muted shrink-0 tabular-nums">
          {words("load", {
            load: formatNumber(one.chat.load, { locale }),
            limit: formatNumber(one.chat.limit, { locale }),
          })}
        </span>
      </span>
    </RadioGroupItem>
  );
}

/**
 * Hands a conversation to a colleague, to a team, or to both.
 *
 * A transfer reaches only who can take a chat now, by the server's own tests, and
 * the others are greyed with the reason. An assignment is the lead's, and goes past
 * a colleague's limit.
 */
function HandOver({
  opened,
  how,
  onClose,
}: {
  opened: Opened;
  how: "transfer" | "assign";
  onClose: () => void;
}) {
  const { config, perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const { can } = useSession();
  const toast = useToast();
  const settled = useSettled(opened);
  const { conversation, ticket } = opened;
  const [team, setTeam] = React.useState("");
  const [person, setPerson] = React.useState<string | null>(null);
  const [note, setNote] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [refused, setRefused] = React.useState<AppError | null>(null);
  const [asked, setAsked] = React.useState(false);

  const teams = useTeams();
  const mine = useAgent()?.departments;
  const { data, error, refetch } = useOperators(conversation.id, team || undefined);
  const transfer = how === "transfer";
  const dialog = config.dialogs[how]!;
  const moves = team !== "" && team !== conversation.departmentId;
  const needsNote = transfer || moves;
  const teamName = teams?.find(({ id }) => id === team)?.name;
  const chosen = data?.operators.find(({ id }) => id === person);
  const usable = chosen && !(transfer && awayReason(chosen)) ? chosen.id : null;
  // A team alone takes a transfer only while somebody on it can.
  const teamFull = transfer && team !== "" && !usable && data?.team?.takesChatNow === false;
  const nothing = !usable && !team;

  const send = async () => {
    setAsked(true);
    if (nothing || (needsNote && !note.trim())) return;
    setSending(true);
    setRefused(null);
    const params = { id: conversation.id };
    const said = note.trim();
    try {
      if (transfer) {
        const body = {
          note: said,
          ...(usable && { toAgentId: usable }),
          ...(team && { toDepartmentId: team }),
        } as Body<"transferHelpdeskChat">;
        await perform(transferHelpdeskChat, { params, body, leaves: true });
        toast({ title: t(dialog.toast!), variant: "success" });
        onClose();
        // The answer does not say whether it is still in sight; the operator's teams do.
        const left =
          moves && !can(OVERSEES) && mine !== undefined && !mine.some(({ id }) => id === team);
        settled(
          left
            ? {
                conversationId: conversation.id,
                assigneeId: usable,
                departmentId: team,
                department: null,
              }
            : null,
          teamName,
        );
      } else {
        const body = {
          ...(usable && { assigneeId: usable }),
          ...(moves && { departmentId: team }),
          ...(said && { note: said }),
        } as Body<"assignHelpdeskConversation">;
        const answer = (await perform(assignHelpdeskConversation, {
          params,
          body,
          leaves: true,
        })) as Answer<"assignHelpdeskConversation">;
        toast({ title: t(dialog.toast!), variant: "success" });
        onClose();
        settled(answer.moved, teamName);
      }
    } catch (failure) {
      if (!isAppError(failure)) throw failure;
      setRefused(failure);
      // Whoever was free has gone meanwhile.
      if (failure.key === "helpdesk.transfer_target_unavailable") void refetch();
    } finally {
      setSending(false);
    }
  };

  const noteError =
    refused?.fields?.note ??
    (asked && needsNote && !note.trim() ? words("note-needed") : undefined);
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} values={{ name: headlineOf(conversation, ticket, reading) }} />
      <ModalBody scroll className="flex flex-col gap-5">
        <fieldset className="min-w-0">
          <legend className="text-theme-sm text-foreground mb-2 font-medium">
            {words(transfer ? "colleague" : "agent")}
          </legend>
          {error ? (
            <ReadFailure error={error} onRetry={() => void refetch()} />
          ) : !data ? (
            <SkeletonText lines={4} />
          ) : data.operators.length === 0 ? (
            <p className="text-theme-sm text-foreground-muted">{words("nobody-there")}</p>
          ) : (
            <RadioGroup
              value={person ?? ""}
              onValueChange={setPerson}
              aria-label={words(transfer ? "colleague" : "agent")}
              className="gap-2"
            >
              {data.operators.map((one) => {
                const why = awayReason(one);
                return (
                  <Colleague
                    key={one.id}
                    one={one}
                    off={transfer && why !== null}
                    why={!transfer && why === "away-full" ? "full-still" : why}
                  />
                );
              })}
            </RadioGroup>
          )}
          {person && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="mt-2"
              onClick={() => setPerson(null)}
            >
              {words("nobody-chosen")}
            </Button>
          )}
        </fieldset>
        {transfer && can(LEADS) && <Note tone="info">{words("full-use-assign")}</Note>}
        <FormField
          label={words(transfer ? "or-to-a-team" : "team")}
          description={words("team-help")}
          error={teamFull ? words("team-full") : refused?.fields?.departmentId}
        >
          <NativeSelect
            value={team}
            onChange={({ target }) => {
              setTeam(target.value);
              setPerson(null);
            }}
          >
            <option value="">{words(transfer ? "none-chosen" : "no-change")}</option>
            {teams?.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField
          label={t(`dialogs.${how}.fields.note.label`)}
          description={t(`dialogs.${how}.fields.note.help`)}
          required={needsNote}
          error={noteError}
        >
          <Textarea
            rows={3}
            dir="auto"
            maxLength={LONGEST_NOTE}
            value={note}
            onChange={({ target }) => setNote(target.value)}
          />
        </FormField>
        {asked && nothing && (
          <p role="alert" className="text-theme-sm text-danger-strong">
            {words("choose-somebody")}
          </p>
        )}
        {refused && !refused.fields?.note && !refused.fields?.departmentId && (
          <div role="alert">
            <Note tone="danger">{refused.message}</Note>
          </div>
        )}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("cancel")}
        </Button>
        <Button type="button" loading={sending} disabled={teamFull} onClick={() => void send()}>
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

export const TransferDialog = ({ record, onClose }: CustomDialogProps) => (
  <HandOver opened={record as Opened} how="transfer" onClose={onClose} />
);
export const AssignDialog = ({ record, onClose }: CustomDialogProps) => (
  <HandOver opened={record as Opened} how="assign" onClose={onClose} />
);
