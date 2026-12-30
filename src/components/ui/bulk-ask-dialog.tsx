"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { DateTimeInput } from "@/components/ui/datetime-input";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/ui/modal";
import { NativeSelect } from "@/components/ui/native-select";
import { NumberInput } from "@/components/ui/number-input";
import type { BulkAction, BulkAsk } from "@/lib/api/bulk";
import { instantOf } from "@/lib/instant";

/** A day and time are typed by the clock on the wall, and sent as the instant they are. */
const sentAs = ({ kind }: BulkAsk, value: string): string | number =>
  kind === "number"
    ? Number(value)
    : kind === "datetime"
      ? instantOf(value.slice(0, 10), value.slice(11, 16))
      : value;

/**
 * What an action asks for before it runs, asked once for the whole selection.
 * The button runs it with the same word it was started with, and is held back
 * until every value it needs is there.
 */
export default function AskDialog({
  action,
  subject,
  pending,
  onClose,
  onRun,
}: {
  action: BulkAction;
  subject: string;
  pending: boolean;
  onClose: () => void;
  onRun: (params: Readonly<Record<string, string | number>>) => void;
}) {
  const t = useTranslations("bulk");
  const asks: readonly BulkAsk[] = action.asks ?? [];
  const [values, setValues] = React.useState<Record<string, string>>({});
  const missing = asks.some((ask) => !ask.optional && !values[ask.key]?.trim());
  const set = (key: string, value: string) => setValues((now) => ({ ...now, [key]: value }));

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <ModalHeader title={action.label} description={subject} />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (missing) return;
          const params = Object.fromEntries(
            asks.flatMap((ask) => {
              const value = values[ask.key]?.trim();
              if (!value) return [];
              return [[ask.key, sentAs(ask, value)] as const];
            }),
          );
          onRun(params);
        }}
      >
        <ModalBody className="flex flex-col gap-4">
          {asks.map((ask) => (
            <FormField
              key={ask.key}
              label={ask.label}
              description={ask.help}
              required={!ask.optional}
            >
              {ask.kind === "select" ? (
                <NativeSelect
                  value={values[ask.key] ?? ""}
                  disabled={ask.loading}
                  onChange={(event) => set(ask.key, event.target.value)}
                >
                  <option value="">{ask.loading ? t("loading") : t("choose")}</option>
                  {(ask.options ?? []).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </NativeSelect>
              ) : ask.kind === "number" ? (
                <NumberInput
                  value={values[ask.key] ? Number(values[ask.key]) : null}
                  min={0}
                  onChange={(value) => set(ask.key, value === null ? "" : String(value))}
                />
              ) : ask.kind === "datetime" ? (
                <DateTimeInput
                  value={values[ask.key] || null}
                  onChange={(value) => set(ask.key, value ?? "")}
                />
              ) : (
                <Input
                  value={values[ask.key] ?? ""}
                  onChange={(event) => set(ask.key, event.target.value)}
                />
              )}
            </FormField>
          ))}
        </ModalBody>
        <ModalFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button type="submit" disabled={missing} loading={pending}>
            {action.label}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
