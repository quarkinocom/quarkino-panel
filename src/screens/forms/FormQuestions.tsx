"use client";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { getForm, listFormFields, updateForm } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { metaLine } from "@/lib/format";
import type { RecordSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { ordered, TYPES, type Bank, type Form, type Question } from "./forms";

const formSource: RecordSource<Form> = {
  operation: getForm,
  pick: (answer: Answer<"getForm">) => answer.form,
};

/** What may be added: a retired question is refused, so it is not asked for. */
const bankOf = (type: string): RecordSource<readonly Bank[]> => ({
  operation: listFormFields,
  query: () => ({ pageSize: "100", isActive: "true", ...(type ? { type } : {}) }),
  pick: (answer: Answer<"listFormFields">) => answer.fields,
});

/**
 * The questions of the form, in order, and the bank to add one from.
 *
 * Each save sends the whole set, as the contract replaces it. A question's label here and
 * its show-when condition are kept as they were: they are not edited in this block.
 */
export function FormQuestions() {
  const { params, offered, perform, reading } = usePage();
  const { words } = reading;
  const toast = useToast();
  const { record: form, error, refetch } = useRecord(formSource);
  const [type, setType] = React.useState("");
  const { record: bank } = useRecord(bankOf(type));
  const [edited, setEdited] = React.useState<readonly Question[] | null>(null);
  const [saving, setSaving] = React.useState(false);

  const served = React.useMemo(() => (form ? ordered(form.fields) : null), [form]);
  const rows = edited ?? served;
  if (!rows) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={3} />
    );
  }

  const mayEdit = offered(updateForm);
  const change = (next: Question[]) => setEdited(next);
  const move = (index: number, by: number) => {
    const next = [...rows];
    const [one] = next.splice(index, 1);
    next.splice(index + by, 0, one!);
    change(next);
  };
  const taken = new Set(rows.map(({ fieldId }) => fieldId));
  const available = (bank ?? []).filter(
    ({ id, isActive }) => id && isActive !== false && !taken.has(id),
  );
  const add = (id: string) => {
    const found = (bank ?? []).find((one) => one.id === id);
    if (!found) return;
    change([
      ...rows,
      {
        fieldId: found.id,
        key: found.key,
        label: found.label,
        type: found.type,
        required: found.requiredByDefault === true,
      },
    ]);
  };
  // The save replaces the whole set, so a question that cannot be named in it would be
  // taken out of the form by a save that never mentioned it.
  const whole = rows.every(({ fieldId }) => Boolean(fieldId));
  const save = async () => {
    setSaving(true);
    try {
      await perform(updateForm, {
        params: { id: params.id ?? form?.id ?? "" },
        body: {
          fields: rows.flatMap(({ fieldId, required, labelOverride, visibleWhen }, index) =>
            fieldId
              ? [
                  {
                    fieldId,
                    required: required === true,
                    sortOrder: index,
                    labelOverride: labelOverride ?? null,
                    visibleWhen: visibleWhen ?? null,
                  },
                ]
              : [],
          ),
        } satisfies Body<"updateForm">,
      });
      setEdited(null);
      toast({ title: words("questions-saved"), variant: "success" });
    } catch (error) {
      if (!isAppError(error)) throw error;
      toast({ title: error.message, variant: "error", requestId: error.requestId });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-3">
      {rows.length === 0 ? (
        <p className="text-theme-sm text-foreground-muted">{words("no-questions")}</p>
      ) : (
        <ItemGroup separated className="w-full">
          {rows.map((question, index) => {
            const name = question.label ?? question.key ?? "";
            return (
              <Item key={question.fieldId ?? index} className="flex-wrap">
                <ItemContent>
                  <ItemTitle>
                    <bdi>{name}</bdi>
                  </ItemTitle>
                  <ItemDescription>
                    {metaLine(
                      [
                        words("question-line", {
                          key: question.key ?? "",
                          type: question.type ? words(`type.${question.type}`) : "",
                        }),
                        question.labelOverride &&
                          words("label-here", { label: question.labelOverride }),
                        question.visibleWhen &&
                          words("shows-when", {
                            field: question.visibleWhen.field,
                            value: String(question.visibleWhen.equals),
                          }),
                      ],
                      reading,
                    )}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Checkbox
                    aria-label={words("required-one", { name })}
                    checked={question.required === true}
                    disabled={!mayEdit}
                    onCheckedChange={(checked) =>
                      change(
                        rows.map((one, at) =>
                          at === index ? { ...one, required: checked === true } : one,
                        ),
                      )
                    }
                  />
                  <span className="text-theme-xs text-foreground-muted">{words("required")}</span>
                  {mayEdit && (
                    <>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={words("up-one", { name })}
                        disabled={index === 0}
                        onClick={() => move(index, -1)}
                      >
                        <ArrowUp aria-hidden />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={words("down-one", { name })}
                        disabled={index === rows.length - 1}
                        onClick={() => move(index, 1)}
                      >
                        <ArrowDown aria-hidden />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={words("remove-one", { name })}
                        onClick={() => change(rows.filter((_, at) => at !== index))}
                      >
                        <X aria-hidden />
                      </Button>
                    </>
                  )}
                </ItemActions>
              </Item>
            );
          })}
        </ItemGroup>
      )}
      {mayEdit && (
        <>
          <NativeSelect
            aria-label={words("question-type")}
            value={type}
            onChange={(event) => setType(event.target.value)}
          >
            <option value="">{words("filter-every-type")}</option>
            {TYPES.map((one) => (
              <option key={one} value={one}>
                {words(`type.${one}`)}
              </option>
            ))}
          </NativeSelect>
          {available.length > 0 ? (
            <Select value="" onValueChange={add}>
              <SelectTrigger aria-label={words("add-question")}>
                <SelectValue placeholder={words("add-question")} />
              </SelectTrigger>
              <SelectContent>
                {available.map((one) => (
                  <SelectItem key={one.id} value={one.id ?? ""}>
                    {/* Two questions may share a label; the key tells them apart. */}
                    <span className="flex flex-col">
                      <span>{one.label}</span>
                      <span
                        dir="ltr"
                        translate="no"
                        className="text-theme-xs text-foreground-muted text-start"
                      >
                        {one.key}
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <p className="text-theme-sm text-foreground-muted">{words("bank-empty")}</p>
          )}
          <Button
            type="button"
            size="sm"
            disabled={edited === null || saving || !whole}
            onClick={() => void save()}
          >
            {words("save-questions")}
          </Button>
        </>
      )}
    </div>
  );
}
