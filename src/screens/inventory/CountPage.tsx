"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { NumberInput } from "@/components/ui/number-input";
import { NumberValue } from "@/components/ui/number-value";
import { SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { listStock, recordStocktakeCounts } from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import { useApi } from "@/lib/api/react/hooks";
import { useUnsavedWork } from "@/lib/api/react/unsaved-work";
import type { Answer, Body } from "@/lib/api/shapes";
import { ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { readUnsent, writeUnsent } from "@/lib/unsent/local-store";
import { SectionCard } from "@/lib/pages/block-card";

import {
  countedAt,
  isOpen,
  oneStocktake,
  stocktakeName,
  unitName,
  type Listed,
  type Stocktake,
} from "./stock";
import { listedIn } from "./unit-names";

/** The contract takes no more counts at once. */
const MOST = 200;
/** The contract's largest count of one unit. */
const LARGEST = 2_147_483_647;

interface Count {
  id: string;
  name: string;
  code: string;
  quantity: number;
  note: string;
  /** When it was counted, which may be long before it is sent. */
  at?: string;
}

const isCount = (value: unknown): value is Count => {
  const count = value as Partial<Count> | null;
  return (
    typeof count?.id === "string" &&
    typeof count.name === "string" &&
    typeof count.code === "string" &&
    typeof count.note === "string" &&
    Number.isInteger(count.quantity)
  );
};
const sameCount = (one: Count, other: Count) =>
  one.id === other.id &&
  one.quantity === other.quantity &&
  one.note === other.note &&
  one.at === other.at;

/** The counts of one stocktake that are not sent yet. A reload finds them again. */
function useWaiting(stocktake: string) {
  const [waiting, setWaiting] = React.useState(() => readUnsent(stocktake, isCount));
  const change = (next: (now: readonly Count[]) => Count[]) => {
    setWaiting(next);
    // From what is stored, which another tab may have added to.
    writeUnsent(stocktake, next(readUnsent(stocktake, isCount)));
  };
  return [waiting, change] as const;
}

const sameCode = (one: string | null, other: string) =>
  one?.trim().toLowerCase() === other.trim().toLowerCase();

/** The next unit: its code, and how many of it are on the shelf. */
function NextCount({ full, onCount }: { full: boolean; onCount: (count: Count) => void }) {
  const { reading } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const api = useApi();
  const [code, setCode] = React.useState("");
  const [quantity, setQuantity] = React.useState<number | null>(null);
  const [note, setNote] = React.useState("");
  const [problem, setProblem] = React.useState<{ code?: string; quantity?: string }>({});
  const [finding, setFinding] = React.useState(false);
  const first = React.useRef<HTMLInputElement>(null);
  useUnsavedWork(code !== "" || quantity !== null || note !== "");

  const find = async () => {
    const wanted = code.trim();
    const enough = quantity !== null && Number.isInteger(quantity) && quantity >= 0;
    setProblem({
      ...(wanted ? {} : { code: words("needed") }),
      ...(enough ? {} : { quantity: words("needed") }),
    });
    if (!wanted || !enough) return;
    setFinding(true);
    try {
      const { items } = await api.list<Listed>(listStock.path, listStock.list, {
        ...emptyListQuery(100),
        search: wanted,
      });
      const unit = items.find((one) => sameCode(one.code, wanted));
      if (!unit) return setProblem({ code: words("no-such-code") });
      onCount({
        id: unit.id,
        name: unitName(unit, reading),
        code: unit.code!,
        quantity,
        note: note.trim(),
        at: new Date().toISOString(),
      });
      setCode("");
      setQuantity(null);
      setNote("");
      first.current?.focus();
    } catch (error) {
      setProblem({ code: isAppError(error) ? error.message : tPages("not-saved-body") });
    } finally {
      setFinding(false);
    }
  };

  return (
    <Card>
      <CardContent>
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!finding && !full) void find();
          }}
        >
          <FormField
            label={words("code")}
            description={words("code-help")}
            error={problem.code}
            required
          >
            <Input
              ref={first}
              dir="ltr"
              value={code}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              onChange={(event) => setCode(event.target.value)}
            />
          </FormField>
          <FormField label={words("shelf-count")} error={problem.quantity} required>
            <NumberInput value={quantity} onChange={setQuantity} min={0} max={LARGEST} />
          </FormField>
          <FormField label={words("count-note")}>
            <Input
              value={note}
              maxLength={2000}
              onChange={(event) => setNote(event.target.value)}
            />
          </FormField>
          {full && <p className="text-theme-sm text-foreground-muted">{words("queue-full")}</p>}
          <div>
            <Button type="submit" variant="outline" loading={finding} disabled={full}>
              {words("add-count")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function Counting() {
  const { params, perform, reading } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [waiting, changeWaiting] = useWaiting(params.id!);
  const [failure, setFailure] = React.useState<string | null>(null);
  const [sending, setSending] = React.useState(false);
  // The units the server said are not in this stocktake, which kept all the rest out.
  const [foreign, setForeign] = React.useState<ReadonlySet<string>>(new Set());
  // The end of a session empties the browser's copy, so the page has to stay then.
  useUnsavedWork(waiting.length > 0);

  const send = async () => {
    setSending(true);
    setFailure(null);
    setForeign(new Set());
    const going = waiting;
    try {
      const answer = (await perform(recordStocktakeCounts, {
        body: {
          counts: going.map(({ id, quantity, note, at }) => ({
            productUnitId: id,
            countedQuantity: quantity,
            note: note || null,
            ...(at ? { countedAt: at } : {}),
          })),
        } satisfies Body<"recordStocktakeCounts">,
      })) as Answer<"recordStocktakeCounts">;
      // What was added while these were on their way is still waiting.
      changeWaiting((now) => now.filter((count) => !going.some((sent) => sameCount(sent, count))));
      toast({ title: words("counts-sent", { count: answer.recorded }), variant: "success" });
    } catch (error) {
      const refused = isAppError(error) ? error : null;
      setForeign(
        new Set(
          refused?.key === "inventory.stocktake_line_not_in_count"
            ? listedIn<{ productUnitId: string }>(refused, "lines").map((one) => one.productUnitId)
            : [],
        ),
      );
      // A device whose clock is wrong could never send: its times are let go.
      const clock = refused?.key === "inventory.stocktake_counted_at_out_of_range";
      if (clock)
        changeWaiting((now) =>
          now.map(({ id, name, code, quantity, note }) => ({ id, name, code, quantity, note })),
        );
      setFailure(
        [refused?.message ?? tPages("not-saved-body"), clock && words("clock-off")]
          .filter(Boolean)
          .join(" "),
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <NextCount
        full={waiting.length >= MOST}
        onCount={(count) =>
          changeWaiting((now) => [count, ...now.filter((other) => other.id !== count.id)])
        }
      />
      <SectionCard title={words("waiting")} ruled>
        <div className="flex flex-col gap-3">
          {failure !== null && (
            <div role="alert">
              <Alert variant="danger" title={words("nothing-recorded")} message={failure} />
            </div>
          )}
          {waiting.length === 0 ? (
            <p className="text-theme-sm text-foreground-muted">{words("nothing-waiting")}</p>
          ) : (
            <>
              <ItemGroup separated>
                {waiting.map((count) => (
                  <Item key={count.id} className="flex-wrap">
                    <ItemContent>
                      <ItemTitle>
                        <bdi>{count.name}</bdi>
                      </ItemTitle>
                      <ItemDescription>
                        <bdi>{count.code}</bdi>
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      {foreign.size > 0 && (
                        <Chips
                          chips={[
                            foreign.has(count.id)
                              ? { label: words("not-in-count"), tone: "danger" }
                              : { label: words("queued"), tone: "neutral" },
                          ]}
                        />
                      )}
                      <NumberValue value={count.quantity} />
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={sending}
                        aria-label={words("take-off", { name: count.name })}
                        onClick={() =>
                          changeWaiting((now) => now.filter(({ id }) => id !== count.id))
                        }
                      >
                        {words("remove")}
                      </Button>
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
              <p className="text-theme-sm text-foreground-muted leading-prose">
                {words(foreign.size > 0 ? "take-red" : "waiting-help")}
              </p>
              <div>
                <Button type="button" loading={sending} onClick={() => void send()}>
                  {words("send-counts", { count: waiting.length })}
                </Button>
              </div>
            </>
          )}
        </div>
      </SectionCard>
    </>
  );
}

/** Walking the shelves: one code after another, and the counts sent together. */
export function CountPage() {
  const { offered, params, reading, viewHref } = usePage();
  const { words } = reading;
  const { record, error, refetch } = useRecord<Stocktake>(oneStocktake);
  if (!record) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={6} />
    );
  }
  if (!offered(recordStocktakeCounts) || !offered(listStock))
    return <ErrorState kind="forbidden" />;
  return (
    <div className="flex max-w-prose flex-col gap-4">
      <p className="text-foreground">
        <bdi className="font-medium">{stocktakeName(record, reading)}</bdi>{" "}
        <span className="text-foreground-muted">
          {countedAt(record, reading)} ·{" "}
          {words("counted-of", { counted: record.linesCounted, lines: record.lines })}
        </span>
      </p>
      {isOpen(record) ? (
        <Counting />
      ) : (
        <div className="flex flex-col items-start gap-3">
          <p className="text-foreground-muted">{words("stocktake-closed")}</p>
          <Button asChild size="sm" variant="outline">
            <Link href={viewHref("stocktake", params)}>{words("back-to-stocktake")}</Link>
          </Button>
        </div>
      )}
    </div>
  );
}
