"use client";
import { NativeSelect } from "@/components/ui/native-select";
import { NumberInput } from "@/components/ui/number-input";
import { RepeaterInput } from "@/components/ui/repeater-input";
import { useFormField } from "@/components/ui/form-field";
import type { FieldControlProps } from "@/lib/forms/registry";
import { usePage } from "@/lib/pages/PageProvider";

import { useCurrencies } from "./lists";
import { pricesOf, type Price } from "./prices";

const AT = "views.giftForm.sections.price-per-currency.fields.prices";

/** What a wrapping costs, one row for each currency. A currency already priced is not offered again. */
export function PricesField({ value, onChange, disabled }: FieldControlProps<Price[]>) {
  const { reading, t } = usePage();
  const field = useFormField({ role: "group" });
  const currencies = useCurrencies();
  const prices = pricesOf(value);
  const taken = new Set(prices.map(({ currency }) => currency));
  const isDisabled = disabled ?? Boolean(field.disabled);
  return (
    <div className="flex flex-col gap-3">
      {currencies.failed && (
        <p className="text-theme-sm text-foreground-muted">{reading.words("no-currency")}</p>
      )}
      <RepeaterInput<Price>
        value={prices}
        onChange={onChange}
        createRow={() => ({ currency: "", amount: null })}
        addLabel={t(`${AT}.add`)}
        disabled={isDisabled}
        invalid={field["aria-invalid"] === true}
        columns={[
          {
            key: "currency",
            header: t(`${AT}.columns.currency.label`),
            render: ({ row, label, update, disabled: off }) => (
              <NativeSelect
                aria-label={label}
                value={row.currency}
                disabled={off}
                onChange={(event) => update({ ...row, currency: event.target.value })}
              >
                <option value="" />
                {row.currency && !currencies.options.some((one) => one.value === row.currency) && (
                  <option value={row.currency}>{row.currency}</option>
                )}
                {currencies.options
                  .filter((one) => one.value === row.currency || !taken.has(one.value))
                  .map((one) => (
                    <option key={one.value} value={one.value}>
                      {one.label}
                    </option>
                  ))}
              </NativeSelect>
            ),
          },
          {
            key: "price",
            header: t(`${AT}.columns.price.label`),
            render: ({ row, label, update, disabled: off }) => (
              <NumberInput
                aria-label={label}
                value={row.amount}
                min={0}
                controls={false}
                words
                unit={row.currency || undefined}
                disabled={off}
                onChange={(amount) => update({ ...row, amount })}
              />
            ),
          },
        ]}
      />
    </div>
  );
}
