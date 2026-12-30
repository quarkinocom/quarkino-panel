"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { RecordActions, type RecordAction } from "@/components/ui/record-actions";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { isAppError } from "@/lib/api/app-error";
import { useSession } from "@/lib/api/react/SessionProvider";

import type { ActionRefused, PageBinding } from "./binding";
import { PageIcon } from "./icons";
import { operationOf, usePage, type Subject } from "./PageProvider";
import type { PageAction, PageConfig } from "./schema";

/** Reads the page again, rather than changing anything. */
const isRefresh = (action: PageAction) =>
  !action.to && action.operation?.method === "GET" && !action.operation.file;

/** Whether an address is outside the panel: a phone number, a map. */
const isOutside = (href: string) => !href.startsWith("/");

/** Leaves the panel open: a page opens beside it, and a number is handed to the phone. */
const leave = (href: string) => {
  if (/^https?:/.test(href)) window.open(href, "_blank", "noopener,noreferrer");
  else window.location.assign(href);
};

/** The confirmation an action leads to, where that is all its dialog is. */
function confirmationOf(config: PageConfig, binding: PageBinding, action: PageAction) {
  const id = action.to?.startsWith("dialog:") ? action.to.slice("dialog:".length) : null;
  const dialog = id === null ? undefined : config.dialogs[id];
  // The binding may draw one itself, and then it is opened like any other dialog.
  if (id === null || binding.dialogs?.[id]?.kind === "custom") return null;
  return dialog?.kind === "confirm" ? { id, dialog } : null;
}

const nothingKnown = () => undefined;

/** Whether an action is drawn for this subject, and what doing it does. */
export function usePageActions() {
  const { config, binding, t, params, tools, offered, perform, setOpened, reading, hrefOf } =
    usePage();
  const toast = useToast();
  const tPages = useTranslations("pages");
  const useKnown = binding.useKnown ?? nothingKnown;
  const known = useKnown();
  const { workspaceId, session } = useSession();
  const place = { workspaceId, me: session?.id };

  const available = (action: PageAction, subject: Subject): boolean =>
    offered(operationOf(config, action)) &&
    // One that opens a dialog also needs what the dialog calls.
    (!action.to?.startsWith("dialog:") ||
      offered(operationOf(config, { ...action, operation: undefined }))) &&
    (binding.actions?.[action.id]?.when?.(subject.record, known, place) ?? true) &&
    binding.actions?.[action.id]?.copies?.(subject.record, reading) !== null &&
    // One that opens another screen, for a record that has nothing there; or a
    // page of this one that the record has none of.
    ((!binding.actions?.[action.id]?.href && !action.to?.startsWith("view:")) ||
      hrefOf(action, subject) !== null);

  /** Puts what an action copies on the clipboard, and says so. */
  const copy = async (action: PageAction, subject: Subject): Promise<void> => {
    const value = binding.actions?.[action.id]?.copies?.(subject.record, reading);
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      toast({ title: tPages("not-copied"), variant: "error" });
      return;
    }
    if (action.toast) toast({ title: t(action.toast), variant: "success" });
  };

  /** Sends an action that calls its operation itself. */
  const call = async (action: PageAction, subject: Subject): Promise<void> => {
    const own = binding.actions?.[action.id];
    if (!action.operation) return;
    let answer: unknown;
    try {
      answer = await perform(
        action.operation,
        own?.request?.(subject.record, params, subject.query, place),
      );
    } catch (error) {
      const leads = isAppError(error) && error.key ? own?.refusedTo?.[error.key] : undefined;
      if (!leads || !isAppError(error)) throw error;
      tools.open(
        leads,
        { record: subject.record, reason: error.message } satisfies ActionRefused<unknown>,
        subject.name,
      );
      // The question gives way to the answer, and must not close it.
      return new Promise<never>(() => {});
    }
    // The browser says a file has come, and `perform` when it has not yet.
    const operation = action.operation;
    // A reversible action is done at once and offers its undo, rather than asking first.
    const undo = own?.undo?.(subject.record, params);
    if (action.toast && !operation.file)
      toast({
        title: t(action.toast, own?.answered?.(answer as never)),
        variant: "success",
        ...(undo && {
          action: {
            label: tPages("undo"),
            onClick: () =>
              void perform(operation, undo).then(
                () => toast({ title: tPages("undone"), variant: "info" }),
                () => toast({ title: tPages("undo-failed"), variant: "error" }),
              ),
          },
          duration: 10_000,
        }),
      });
    own?.after?.(subject.record, tools);
  };

  /** Sends a dialog that only asks "are you sure". */
  const confirm = async (id: string, subject: Subject): Promise<void> => {
    const dialog = config.dialogs[id]!;
    const own = binding.dialogs?.[id];
    if (own?.kind !== "confirm" || !dialog.confirm.operation) return;
    let answer: unknown;
    try {
      answer = await perform(
        dialog.confirm.operation,
        own.request(subject.record, params, subject.query),
      );
    } catch (error) {
      const said = isAppError(error) && error.key ? own.refusals?.[error.key] : undefined;
      if (said) {
        tools.open(said, { error, record: subject.record }, subject.name);
        return;
      }
      if (!isAppError(error) || !error.key || !own.overtaken?.includes(error.key)) throw error;
      toast({ title: error.message, variant: "info" });
      tools.refresh();
      return;
    }
    if (dialog.toast && !dialog.confirm.operation.file)
      toast({
        title: t(dialog.toast, {
          ...dialogValues(id, subject),
          ...own.answered?.(answer as never),
        }),
        variant: "success",
      });
    own.after?.(answer as never, tools, subject.record, params);
  };

  /** The words of a dialog, with the subject's name in them. */
  const dialogValues = (id: string, subject: Subject): Record<string, string | number> => {
    const own = binding.dialogs?.[id];
    return {
      name: subject.name,
      ...(own && own.kind !== "custom" ? own.values?.(subject.record, reading) : undefined),
    };
  };

  /** What the operator types before the dialog lets them confirm, if anything. */
  const typedFor = (id: string, subject: Subject): string | undefined => {
    const own = binding.dialogs?.[id];
    return config.dialogs[id]?.typed && own?.kind === "confirm"
      ? own.typed?.(subject.record)
      : undefined;
  };

  /** Fetches a file. The control is still there to say it is busy; only a failure is told. */
  const download = async (action: PageAction, subject: Subject): Promise<void> => {
    try {
      await call(action, subject);
    } catch (error) {
      if (!isAppError(error)) throw error;
      if (error.told) return;
      toast({ title: error.message, variant: "error", requestId: error.requestId });
    }
  };

  /** What a button or a menu entry does when it is not a link. */
  const start = (action: PageAction, subject: Subject): void => {
    if (binding.actions?.[action.id]?.copies) void copy(action, subject);
    else if (action.to) setOpened({ dialog: action.to.slice("dialog:".length), subject });
    else if (isRefresh(action)) tools.refresh();
    // One that can be undone is done at once; every other write from a bare button asks first.
    else if (binding.actions?.[action.id]?.undo)
      void call(action, subject).catch((error: unknown) =>
        toast({
          title: isAppError(error) ? error.message : tPages("not-saved-body"),
          variant: "error",
        }),
      );
    else setOpened({ action, subject });
  };

  /** What a confirmation says: its sentence, and the warning beside it. */
  const describe = (id: string, subject: Subject): React.ReactNode => {
    const { body, callout } = config.dialogs[id]!;
    const values = dialogValues(id, subject);
    return (
      <>
        {body && t(body, values)}
        {callout && <span className="text-foreground mt-3 block">{t(callout.body, values)}</span>}
      </>
    );
  };

  /** The pages of what a refusal says is in the way, for a dialog that knows them. */
  const leadsFor = (id: string, subject: Subject) => {
    const own = binding.dialogs?.[id];
    if (own?.kind !== "confirm" || !own.leads) return undefined;
    return function Leads(error: unknown): React.ReactNode {
      const leads = isAppError(error)
        ? own.leads!(error, subject.record, reading).filter(({ operation }) => offered(operation))
        : [];
      return (
        leads.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {leads.map(({ href, label }) => (
              <li key={href}>
                <Button asChild size="sm" variant="outline">
                  <Link href={href}>{label}</Link>
                </Button>
              </li>
            ))}
          </ul>
        )
      );
    };
  };

  return {
    available,
    call,
    confirm,
    copy,
    describe,
    dialogValues,
    download,
    leadsFor,
    start,
    typedFor,
  };
}

/** One action as a button, or as a link where it goes somewhere. */
export function ActionButton({
  action,
  subject,
  label,
  size = "sm",
  look = "button",
}: {
  action: PageAction;
  subject: Subject;
  /** Instead of the action's own words. */
  label?: string | null;
  size?: "sm" | "md";
  /** `link`: plain words in the brand's colour, as at the foot of a table's card. */
  look?: "button" | "link";
}) {
  const { t, hrefOf } = usePage();
  const { available, download, start } = usePageActions();
  const [busy, setBusy] = React.useState(false);
  if (!available(action, subject)) return null;

  const href = hrefOf(action, subject);
  const words = label ?? t(action.label);
  const linked = look === "link";
  const variant = linked
    ? "ghost"
    : action.primary
      ? "primary"
      : isRefresh(action)
        ? "ghost"
        : "outline";
  const tone = linked ? "text-primary-strong hover:text-primary-strong" : undefined;

  if (href !== null) {
    return (
      <Button asChild size={size} variant={variant} className={tone}>
        {isOutside(href) ? (
          <a
            href={href}
            {...(/^https?:/.test(href) && { target: "_blank", rel: "noopener noreferrer" })}
          >
            <PageIcon name={action.icon} />
            {words}
          </a>
        ) : (
          <Link href={href}>
            <PageIcon name={action.icon} />
            {words}
          </Link>
        )}
      </Button>
    );
  }
  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      className={tone}
      startIcon={action.icon && <PageIcon name={action.icon} />}
      loading={busy}
      onClick={() => {
        if (action.to || !action.operation?.file) return start(action, subject);
        setBusy(true);
        void download(action, subject).finally(() => setBusy(false));
      }}
    >
      {words}
    </Button>
  );
}

/**
 * A state drawn as the switch that changes it. It moves when the server's answer
 * is read again and not before: what it starts may still be refused or called off.
 */
export function ActionSwitch({
  checked,
  action,
  subject,
  label,
}: {
  checked: boolean;
  /** What pressing it does. Without one, or not offered, it only shows. */
  action: PageAction | undefined;
  subject: Subject;
  label: string;
}) {
  const { binding, reading } = usePage();
  const { available, start } = usePageActions();
  const reasonId = React.useId();
  const offered = action !== undefined && available(action, subject);
  const held =
    action && !offered ? binding.actions?.[action.id]?.held?.(subject.record, reading) : null;
  if (held) {
    // Kept as it is by the record itself, not by who is looking: the state is
    // read at full strength, the switch keeps its tab stop, and it says why.
    return (
      <>
        <Switch
          aria-label={`${subject.name}: ${label}`}
          aria-readonly="true"
          aria-describedby={reasonId}
          checked={checked}
          onCheckedChange={() => undefined}
        />
        <span id={reasonId} className="sr-only">
          {held}
        </span>
      </>
    );
  }
  return (
    <Switch
      aria-label={`${subject.name}: ${label}`}
      checked={checked}
      disabled={!offered}
      onCheckedChange={() => offered && start(action, subject)}
    />
  );
}

export function ActionButtons({
  actions = [],
  subject,
  look,
}: {
  actions?: readonly PageAction[];
  subject: Subject;
  /** `link` in a card's head, as the boards draw a block's actions. */
  look?: "button" | "link";
}) {
  return actions.map((action) => (
    <ActionButton key={action.id} action={action} subject={subject} look={look} />
  ));
}

/** The actions behind the `⋯` of a row or a header. Nothing when none applies. */
export function ActionMenu({
  actions = [],
  subject,
  title,
}: {
  actions?: readonly PageAction[];
  subject: Subject;
  /** What the menu acts on, where the subject has no name of its own: the page's title. */
  title?: string;
}) {
  const { config, binding, t, hrefOf } = usePage();
  const tPages = useTranslations("pages");
  const router = useRouter();
  const {
    available,
    call,
    confirm,
    copy,
    describe,
    dialogValues,
    download,
    leadsFor,
    start,
    typedFor,
  } = usePageActions();

  const entries = actions
    .filter((action) => available(action, subject))
    .map((action): RecordAction => {
      const label = t(action.label);
      const base = {
        id: action.id,
        label,
        icon: action.icon && <PageIcon name={action.icon} />,
      };
      const href = hrefOf(action, subject);
      if (href !== null)
        return { ...base, onSelect: () => (isOutside(href) ? leave(href) : router.push(href)) };
      if (binding.actions?.[action.id]?.copies)
        return { ...base, onSelect: () => copy(action, subject) };

      const asked = confirmationOf(config, binding, action);
      if (asked) {
        const { id, dialog } = asked;
        const values = dialogValues(id, subject);
        const danger = action.tone === "danger" || dialog.tone === "danger";
        return {
          ...base,
          tone: danger ? "danger" : "default",
          confirm: {
            title: t(dialog.title, values),
            description: describe(id, subject),
            confirmLabel: t(dialog.confirm.label),
            cancelLabel: tPages("cancel"),
            typed: typedFor(id, subject),
            afterRefusal: leadsFor(id, subject),
          },
          onSelect: () => confirm(id, subject),
        };
      }
      if (action.to || isRefresh(action)) {
        return { ...base, onSelect: () => start(action, subject) };
      }
      if (action.operation?.file) return { ...base, onSelect: () => download(action, subject) };
      if (binding.actions?.[action.id]?.undo)
        return { ...base, onSelect: () => call(action, subject) };
      return {
        ...base,
        tone: action.tone === "danger" ? "danger" : "default",
        confirm: {
          title: tPages("confirm-title", { action: label }),
          description: tPages("confirm-body", { name: subject.name }),
          confirmLabel: label,
          cancelLabel: tPages("cancel"),
        },
        onSelect: () => call(action, subject),
      };
    });

  return <RecordActions actions={entries} record={subject.name || title || ""} />;
}

/**
 * The actions in a page's heading. Beside it on a wide screen; on a phone only
 * the main one stays a button and the rest go behind one `⋯`, which opens as a
 * sheet there. A heading of four buttons wraps into a wall above the page.
 */
export function PageActions({
  actions = [],
  more = [],
  subject,
  title,
  part = "all",
}: {
  actions?: readonly PageAction[];
  /** The ones that are behind `⋯` on every screen. */
  more?: readonly PageAction[];
  subject: Subject;
  /** The page's title, which names the sheet. */
  title: string;
  /**
   * Which of the two to draw: a phone's header puts `⋯` beside the title and
   * the buttons under it, so it asks for each where it goes.
   */
  part?: "all" | "buttons" | "menu";
}) {
  const phone = useIsMobile();
  // Reading the page again is never the main job on a phone: it stays in the
  // heading, as quiet as on any other page, not as a wide filled button.
  const kept = phone
    ? actions
        .filter((action) => action.primary)
        .map((action) => (isRefresh(action) ? { ...action, primary: undefined } : action))
    : actions;
  const folded = phone ? [...actions.filter((action) => !action.primary), ...more] : more;
  return (
    <>
      {part !== "menu" && <ActionButtons actions={kept} subject={subject} />}
      {part !== "buttons" && <ActionMenu actions={folded} subject={subject} title={title} />}
    </>
  );
}
