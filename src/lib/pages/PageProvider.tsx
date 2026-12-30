"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";

import { useToast } from "@/components/ui/toast";
import { isLocale } from "@/i18n/config";
import { useSwitchLocale } from "@/i18n/useSwitchLocale";
import { isFileAnswer, saveFile } from "@/lib/api/file-answer";
import type { ListQuery } from "@/lib/api/list-query";
import type { Operation } from "@/lib/api/operations";
import { useApi, useApiMutation, useDetail } from "@/lib/api/react/hooks";
import { useSession } from "@/lib/api/react/SessionProvider";
import { useStepUpGate } from "@/lib/api/react/step-up";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import { formatMoney, formatNumber } from "@/lib/format";
import { useSharedScreen } from "@/lib/navigation/NavigationProvider";
import { usePersonHref } from "@/lib/navigation/usePersonHref";

import type {
  PageBinding,
  PageParams,
  PageTools,
  Reading,
  RecordSource,
  RequestParts,
} from "./binding";
import { attemptsOf, endsTheAttempt } from "./attempts";
import { canFillPath, fillPath, type PageAction, type PageConfig } from "./schema";

/** The screen's own words, by the keys its config holds. */
export type PageText = (key: string, values?: Record<string, string | number>) => string;

/** What an action is about: a row, the page's record, or nothing in particular. */
export interface Subject {
  record: unknown;
  name: string;
  /** The parameters of the record's own page. */
  params?: PageParams;
  /** For an action above a list: what the list is showing. */
  query?: ListQuery;
}

export const NO_SUBJECT: Subject = { record: undefined, name: "" };

/** A dialog that is open, and what it is about. `action` is a call that asks first. */
export type OpenDialog = { subject: Subject } & (
  { dialog: string; action?: never } | { action: PageAction; dialog?: never }
);

interface PageState {
  config: PageConfig;
  binding: PageBinding;
  t: PageText;
  reading: Reading;
  params: PageParams;
  tools: PageTools;
  opened: OpenDialog | null;
  setOpened: React.Dispatch<React.SetStateAction<OpenDialog | null>>;
  /** Whether to draw a control that calls this. */
  offered: (operation: Operation | undefined) => boolean;
  /** Every organisation shares the page, and it is changed from the instance's own. */
  readOnly: boolean;
  /** Whether that is why an operation is not offered here. */
  runElsewhere: (operation: Operation | undefined) => boolean;
  /** Where an action leads, or `null` when it does not go to a page. */
  hrefOf: (action: PageAction, subject?: Subject) => string | null;
  /** The address of one of the page's views. */
  viewHref: (view: string, params?: PageParams) => string;
  /** The same, or `null` where a part the address needs is missing. */
  viewHrefIf: (view: string, params?: PageParams) => string | null;
  /** Calls a write, then reads the page again. An answer that is a file is saved. */
  perform: (operation: Operation, parts?: RequestParts) => Promise<unknown>;
  /**
   * The page has been sent to another address and is still drawn here. A form
   * is held still until it goes: the next page can take seconds, and a save
   * pressed again meanwhile is the same record made twice.
   */
  leaving: boolean;
}

const PageContext = React.createContext<PageState | null>(null);

/** For a hand-drawn view, block or dialog: the page it is on. */
export function usePage(): PageState {
  const page = React.useContext(PageContext);
  if (!page) throw new Error("usePage() outside a <PageFromSpec>.");
  return page;
}

/** The cache name of what one operation answers this page. */
export const resourceOf = (config: PageConfig, operation: Operation) =>
  `${config.id}/${operation.id}`;

/**
 * Whether a part of a query's key reads this path or something under it: a
 * record's read is keyed by its path (and query), a list's by `resource#path`.
 */
export const reads = (part: string, path: string) => {
  const at = part.lastIndexOf("#");
  const own =
    at >= 0 && part.indexOf("#") !== at
      ? part.slice(part.indexOf("#") + 1, at)
      : part.slice(at + 1);
  return own === path || own.startsWith(`${path}/`) || own.startsWith(`${path}?`);
};

export function PageProvider({
  config,
  binding,
  t,
  params,
  children,
}: {
  config: PageConfig;
  binding: PageBinding;
  t: PageText;
  params: PageParams;
  children: React.ReactNode;
}) {
  const api = useApi();
  const toast = useToast();
  const tPages = useTranslations("pages");
  const root = useKeyRoot();
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  // Where the page was when it was sent away. Once the address moves, it is not
  // leaving any more, whatever stays drawn.
  const [leavingFrom, setLeavingFrom] = React.useState<string | null>(null);
  const leaving = leavingFrom !== null && leavingFrom === pathname;
  const queryClient = useQueryClient();
  const { offers, signOut } = useSession();
  const shared = useSharedScreen(config.nav);
  const person = usePersonHref();
  const { switchLocale } = useSwitchLocale();
  /** The keys of the attempts nobody has heard the end of, by what they ask. */
  const attempts = attemptsOf(queryClient);
  const stepUp = useStepUpGate();
  const [opened, setOpened] = React.useState<OpenDialog | null>(null);

  // `none`: the page's reads are several resources, and `refresh` names them all.
  const { mutateAsync } = useApiMutation<
    unknown,
    { operation: Operation; parts: RequestParts | undefined; key: string | undefined }
  >({ resource: config.id, invalidate: "none" }, ({ operation, parts, key }) =>
    api.request({
      method: operation.method,
      path: fillPath(operation.path, { ...params, ...parts?.params }),
      query: parts?.query,
      once: parts?.once,
      body: parts?.body,
      file: operation.file,
      ifMatch: parts?.ifMatch,
      idempotencyKey: key,
    }),
  );

  // These two are kept between renders: a table's columns are memoised on them.
  const viewHref = React.useCallback(
    (view: string, own?: PageParams) => fillPath(config.views[view]!.path, { ...params, ...own }),
    [config, params],
  );
  const viewHrefIf = React.useCallback(
    (view: string, own?: PageParams) => {
      const path = config.views[view]!.path;
      return canFillPath(path, { ...params, ...own })
        ? fillPath(path, { ...params, ...own })
        : null;
    },
    [config, params],
  );
  const reading = React.useMemo<Reading>(
    () => ({
      locale,
      words: (key, values) => t(`words.${key}`, values),
      money: (minor, currency) => {
        const word = currency.trim().toUpperCase() === "IRT" ? tPages("toman") : undefined;
        try {
          return formatMoney(minor, currency, locale, { minor: true, word });
        } catch {
          // A currency of the instance's own, whose digits nothing here knows. The
          // server's whole number is said as that, and never divided by a guess.
          return tPages("minor-units", { amount: formatNumber(minor, { locale }), currency });
        }
      },
    }),
    [locale, t, tPages],
  );

  /**
   * Reads this page's answers again. After a delete, what was read of the record
   * that is gone — itself, and anything under its path — is left alone: read
   * again it could only answer 404, in the console, while the page moves on.
   * An action that leaves the page marks the answers stale without reading them.
   */
  const refresh = (gone?: string, reread = true) =>
    void queryClient.invalidateQueries({
      predicate: ({ queryKey }) => {
        const [backend, workspace, resource] = queryKey;
        return (
          backend === root.backend &&
          workspace === root.workspace &&
          (String(resource).startsWith(`${config.id}/`) ||
            (binding.movesMenu === true && resource === "navigation")) &&
          !(gone && queryKey.some((part) => typeof part === "string" && reads(part, gone)))
        );
      },
      refetchType: reread ? "active" : "none",
    });

  const state: PageState = {
    config,
    binding,
    t,
    params,
    reading,
    opened,
    setOpened,
    viewHref,
    viewHrefIf,
    leaving,
    tools: {
      go: (view, own) => {
        const href = viewHref(view, own);
        // Only for another address: one that only changes the query never leaves.
        if (href.split(/[?#]/)[0] !== pathname) setLeavingFrom(pathname);
        router.push(href);
      },
      open: (dialog, record, name = NO_SUBJECT.name) =>
        setOpened({ dialog, subject: { ...NO_SUBJECT, record, name } }),
      refresh: () => refresh(),
      switchLocale: (next) => {
        if (isLocale(next)) switchLocale(next);
      },
      signOut: () => void signOut(),
    },
    offered: (operation) =>
      !operation || (offers(operation) !== "no" && !shared.refuses(operation)),
    readOnly: shared.readOnly,
    runElsewhere: (operation) => operation !== undefined && shared.refuses(operation),
    hrefOf: (action, subject) => {
      const elsewhere = binding.actions?.[action.id]?.href;
      if (elsewhere) return elsewhere(subject?.record, params, { person });
      const id = action.to?.startsWith("view:") ? action.to.slice("view:".length) : null;
      if (id === null) return null;
      const view = config.views[id]!;
      // One form, two pages: an action that changes a record goes to the second.
      const changes = action.operation?.method === "PATCH" || action.operation?.method === "PUT";
      const path = changes && view.kind === "form" && view.editPath ? view.editPath : view.path;
      const query = binding.actions?.[action.id]?.query?.(subject?.record, params);
      // A record that has no such page leads nowhere, and is not offered it.
      if (!canFillPath(path, { ...params, ...subject?.params })) return null;
      const href = fillPath(path, { ...params, ...subject?.params });
      return query ? `${href}?${new URLSearchParams(query)}` : href;
    },
    perform: async (operation, parts) => {
      // One intent is one request: the same operation, on the same record, with
      // the same input, in the same workspace. Input that changes is another.
      const asked = JSON.stringify([root.backend, root.workspace, operation.id, params, parts]);
      const key = operation.idempotent
        ? (parts?.idempotencyKey ?? attempts.get(asked) ?? crypto.randomUUID())
        : undefined;
      if (key) attempts.set(asked, key);
      let answer: unknown;
      try {
        // A step-up runs it again inside, with the same key.
        answer = await mutateAsync({ operation, parts, key });
        attempts.delete(asked);
      } catch (error) {
        // An answer on the merits ends the attempt. Without one it may have
        // happened, and pressing again has to ask about the same one.
        if (endsTheAttempt(error, stepUp?.adapter.required)) attempts.delete(asked);
        throw error;
      }
      if (isFileAnswer(answer)) {
        saveFile(answer);
        return answer;
      }
      // Too long to wait for: the server goes on with it as an export of its own.
      if (operation.file)
        toast({
          title: tPages("file-later"),
          description: tPages("file-later-body"),
          variant: "info",
        });
      refresh(
        operation.method === "DELETE"
          ? fillPath(operation.path, { ...params, ...parts?.params })
          : undefined,
        !parts?.leaves,
      );
      return answer;
    },
  };

  return <PageContext.Provider value={state}>{children}</PageContext.Provider>;
}

/** What a target asks for, where the action itself does not say. */
export function operationOf(config: PageConfig, action: PageAction): Operation | undefined {
  if (action.operation || !action.to) return action.operation;
  const [where, id = ""] = action.to.split(":");
  if (where === "dialog") return config.dialogs[id]?.confirm.operation;
  const view = config.views[id];
  return view?.kind === "form" ? view.submit.operation : undefined;
}

/** One record from the source a binding names. Idle without one. */
export function useRecord<T>(source: RecordSource<T> | undefined) {
  const { config, params } = usePage();
  const path = source ? fillPath(source.operation.path, source.params?.(params) ?? params) : "";
  const query = source?.query?.(params);
  const read = useDetail<unknown>(
    source ? resourceOf(config, source.operation) : config.id,
    path,
    query ? `${path}?${new URLSearchParams(query)}` : path,
    { enabled: source !== undefined },
    query,
  );
  const record =
    read.data === undefined || !source
      ? undefined
      : source.pick
        ? source.pick(read.data as never, params)
        : (read.data as T);
  return { ...read, record };
}
