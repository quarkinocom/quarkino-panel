"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";

import { useToast } from "@/components/ui/toast";
import { isLocale } from "@/i18n/config";
import { useSwitchLocale } from "@/i18n/useSwitchLocale";
import { isAppError } from "@/lib/api/app-error";
import { isFileAnswer, saveFile } from "@/lib/api/file-answer";
import type { ListQuery } from "@/lib/api/list-query";
import type { Operation } from "@/lib/api/operations";
import { useApi, useApiMutation, useDetail } from "@/lib/api/react/hooks";
import { useSession } from "@/lib/api/react/SessionProvider";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import { formatMoney, formatNumber } from "@/lib/format";

import type {
  PageBinding,
  PageParams,
  PageTools,
  Reading,
  RecordSource,
  RequestParts,
} from "./binding";
import { fillPath, type PageAction, type PageConfig } from "./schema";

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
  /** Where an action leads, or `null` when it does not go to a page. */
  hrefOf: (action: PageAction, subject?: Subject) => string | null;
  /** The address of one of the page's views. */
  viewHref: (view: string, params?: PageParams) => string;
  /** Calls a write, then reads the page again. An answer that is a file is saved. */
  perform: (operation: Operation, parts?: RequestParts) => Promise<unknown>;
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
  const queryClient = useQueryClient();
  const { offers, signOut } = useSession();
  const { switchLocale } = useSwitchLocale();
  /** The keys of the attempts nobody has heard the end of, by what they ask. */
  const attempts = React.useRef(new Map<string, string>());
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
   * The addresses of records deleted from here. Their reads are never asked
   * again — the record is gone, and asking is a 404 in the console — and they
   * are dropped from the cache once the page is left.
   */
  const gone = React.useRef(new Set<string>());
  /** Set once the page has asked to go elsewhere: what it shows now is not read again. */
  const leaving = React.useRef(false);
  const ours = (queryKey: readonly unknown[]) =>
    queryKey[0] === root.backend &&
    queryKey[1] === root.workspace &&
    String(queryKey[2]).startsWith(`${config.id}/`);
  /** A key that reads a deleted record, or something under it. */
  const aboutGone = (queryKey: readonly unknown[]) =>
    queryKey.some((part) => {
      if (typeof part !== "string") return false;
      // A record's own read is keyed by its address; a list by `<resource>#<address>`.
      const address = part.slice(part.lastIndexOf("#") + 1);
      return [...gone.current].some(
        (path) =>
          address === path || address.startsWith(`${path}/`) || address.startsWith(`${path}?`),
      );
    });
  React.useEffect(
    () => () => {
      if (gone.current.size > 0)
        queryClient.removeQueries({ predicate: ({ queryKey }) => aboutGone(queryKey) });
    },
    // Once, on the way out: the set is read then, whatever it holds.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Arrived somewhere: what is shown here is read again as usual.
  const pathname = usePathname();
  React.useEffect(() => {
    leaving.current = false;
  }, [pathname]);

  const refresh = () =>
    void queryClient.invalidateQueries({
      predicate: ({ queryKey }) => ours(queryKey) && !aboutGone(queryKey),
      // On the way to another page, that page reads what it needs as it opens;
      // reading this one again would ask for what was just deleted.
      refetchType: leaving.current ? "none" : "active",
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
    tools: {
      go: (view, own) => {
        leaving.current = true;
        router.push(viewHref(view, own));
      },
      open: (dialog, record, name = NO_SUBJECT.name) =>
        setOpened({ dialog, subject: { ...NO_SUBJECT, record, name } }),
      refresh,
      switchLocale: (next) => {
        if (isLocale(next)) switchLocale(next);
      },
      signOut: () => void signOut(),
    },
    offered: (operation) => !operation || offers(operation) !== "no",
    hrefOf: (action, subject) => {
      const elsewhere = binding.actions?.[action.id]?.href;
      if (elsewhere) return elsewhere(subject?.record, params);
      const id = action.to?.startsWith("view:") ? action.to.slice("view:".length) : null;
      if (id === null) return null;
      const view = config.views[id]!;
      // One form, two pages: an action that changes a record goes to the second.
      const changes = action.operation?.method === "PATCH" || action.operation?.method === "PUT";
      const path = changes && view.kind === "form" && view.editPath ? view.editPath : view.path;
      const query = binding.actions?.[action.id]?.query?.(subject?.record, params);
      const href = fillPath(path, { ...params, ...subject?.params });
      return query ? `${href}?${new URLSearchParams(query)}` : href;
    },
    perform: async (operation, parts) => {
      const asked = JSON.stringify([operation.id, params, parts]);
      const key = operation.idempotent
        ? (parts?.idempotencyKey ?? attempts.current.get(asked) ?? crypto.randomUUID())
        : undefined;
      if (key) attempts.current.set(asked, key);
      let answer: unknown;
      try {
        answer = await mutateAsync({ operation, parts, key });
        attempts.current.delete(asked);
      } catch (error) {
        // A refusal ends the attempt. Without an answer it may have happened, and
        // pressing the button again has to ask about the same one.
        if (isAppError(error) && error.status > 0 && error.status < 500)
          attempts.current.delete(asked);
        throw error;
      }
      if (operation.method === "DELETE")
        gone.current.add(fillPath(operation.path, { ...params, ...parts?.params }));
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
      refresh();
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
