import { Circle, Plus, Square, Triangle } from "lucide-react";
import * as React from "react";
import type { ComboboxAction, ComboboxOption } from "@/components/ui/combobox";
import { Combobox } from "@/components/ui/combobox";
import { FormField } from "@/components/ui/form-field";
import { asField, cycle, is, options, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/**
 * The two modes are a variant because they are two different contracts.
 *
 * `multiple` is a discriminated union on the component: `value` is a
 * `string[]`, `onValueChange` takes one, and the chosen options render as
 * chips the operator can remove — with Backspace on an empty input taking the
 * last one back. None of that is reachable from the single-value grid, which
 * is why a mode was found the catalogue documented (`range`, which the
 * component has never had) beside a mode it did not (this one).
 *
 * Two cell components rather than one branching on a boolean: the union is the
 * point, and a single component would have to widen `value` to
 * `string | string[] | null` and cast at every edge — which is the thing the
 * union exists to stop a consumer doing.
 *
 * The second axis, `list`, is not a contract but a treatment: what a row holds.
 * It crosses with `mode` because both grids have to show it — the adornment
 * appears in a chip as well as in the closed control, and a reader who only saw
 * the single grid would not know that.
 */
type Words = (key: string) => string;

/**
 * Three shapes rather than one shape three times.
 *
 * `Select`'s cell makes the same argument and it holds here: the cheapest way
 * to demonstrate that `adornment` takes any node is three recolourings of one
 * circle, which is also what `a11y-rtl` says never to ship. An avatar is
 * deliberately not drawn — it would put an image fixture into every screenshot
 * to demonstrate a prop already demonstrated, and the source it came from
 * fetched those images from a third-party host.
 */
const ICONS = [Circle, Square, Triangle];

/**
 * The options each state hands over.
 *
 * Adorned in every state rather than only the short ones, `long` included: a
 * four-hundred-row list is where a leading glyph has to hold its column and not
 * push the label out of alignment, so a grid that dropped the icons there would
 * be checking the axis everywhere except the place it can fail.
 */
function optionsFor(state: RenderArgs["state"], list: string, t: Words): ComboboxOption[] {
  const adorn = (option: ComboboxOption, index: number): ComboboxOption =>
    list === "adorned"
      ? {
          ...option,
          adornment: React.createElement(cycle(ICONS, index), { className: "size-4" }),
        }
      : option;

  if (is(state, "long")) {
    return Array.from({ length: 400 }, (_, index) =>
      adorn({ value: `r${index}`, label: `Row ${index + 1}` }, index),
    );
  }
  if (is(state, "overflow")) {
    return options.map((option, index) =>
      adorn(index === 0 ? { ...option, label: t("long-option") } : option, index),
    );
  }
  return options.map(adorn);
}

/**
 * The action row, present only in the grid that is about it.
 *
 * `onSelect` is handed the query and this cell throws it away — the catalogue
 * has nothing to create. What it demonstrates is the row: that it is in the
 * list rather than under it, that arrowing reaches it, and that it is the
 * active row when a search matched nothing, which is the state it exists for.
 */
function actionFor(list: string, t: Words): ComboboxAction | undefined {
  return list === "action"
    ? {
        label: t("combobox-create"),
        icon: <Plus className="size-4" aria-hidden="true" />,
        onSelect: () => {},
      }
    : undefined;
}

/**
 * Every outcome of a fetcher, which is what the async states are about.
 *
 * It reads `list` as well, because the three async states are three of the four
 * the gate opens — a fetcher that returned bare options would leave the axis
 * undrawn in exactly the cells a reader has to open to see it.
 */
function useFetcher(state: RenderArgs["state"], list: string, t: Words) {
  return React.useCallback(async () => {
    if (is(state, "error")) throw new Error(t("panel-body"));
    if (is(state, "loading")) await new Promise((resolve) => setTimeout(resolve, 30_000));
    return is(state, "empty") ? [] : optionsFor(state, list, t);
  }, [state, list, t]);
}

const isAsyncState = (state: RenderArgs["state"]) => is(state, "loading", "error", "empty");

function SingleComboboxCell({
  state,
  list,
  t,
}: {
  state: RenderArgs["state"];
  list: string;
  t: Words;
}) {
  const [value, setValue] = React.useState<string | null>(
    is(state, "filled", "overflow", "read-only") ? "a" : null,
  );
  const fetcher = useFetcher(state, list, t);
  const action = actionFor(list, t);

  return (
    <FormField label={t("region")} {...asField(state, t)}>
      {isAsyncState(state) ? (
        <Combobox fetcher={fetcher} action={action} value={value} onValueChange={setValue} />
      ) : (
        <Combobox
          options={optionsFor(state, list, t)}
          action={action}
          value={value}
          onValueChange={setValue}
          disabled={is(state, "disabled")}
          invalid={is(state, "invalid")}
        />
      )}
    </FormField>
  );
}

function MultipleComboboxCell({
  state,
  list,
  t,
}: {
  state: RenderArgs["state"];
  list: string;
  t: Words;
}) {
  // Chips wherever the state is about the field rather than about the value,
  // because chips *are* the mode and a grid of empty boxes is the single grid
  // again. `disabled` earns its selection twice over: it is the only cell that
  // shows what `combobox.tsx` argues for at length — the chips stay readable
  // rather than fading, since they are the only record of what is chosen — and
  // that the clear button leaves rather than sitting there refusing.
  //
  // `read-only` is here for the same reason `disabled` is, and shows the other
  // half of the same argument: the chips stay at full contrast because they are
  // the value, and the crosses that remove them are *absent* rather than
  // greyed — a refused offer is still an offer. `readOnly` is not passed to the
  // control at all; it arrives from the `FormField` above, which is the
  // mechanism at issue.
  //
  // The six left empty are the ones emptiness is the point of: `default`, the
  // three the fetcher owns, `long`, and the live cell.
  //
  // All three chosen where there are chips, against a cap of three and two
  // chips drawn: so the third collapses into `+1 more`, the readout
  // says `3 of 3 chosen`, and the list, opened, says why nothing else can be
  // chosen. The multiple grid is where those three props live.
  const [value, setValue] = React.useState<string[]>(
    is(state, "overflow")
      ? ["a"]
      : is(state, "filled", "invalid", "required", "disabled", "read-only")
        ? ["a", "b", "c"]
        : [],
  );
  const caps = { max: 3, maxVisibleChips: 2, showCount: true } as const;
  const fetcher = useFetcher(state, list, t);
  const action = actionFor(list, t);

  return (
    <FormField label={t("region")} {...asField(state, t)}>
      {isAsyncState(state) ? (
        <Combobox
          multiple
          {...caps}
          fetcher={fetcher}
          action={action}
          value={value}
          onValueChange={setValue}
        />
      ) : (
        <Combobox
          multiple
          {...caps}
          options={optionsFor(state, list, t)}
          action={action}
          value={value}
          onValueChange={setValue}
          disabled={is(state, "disabled")}
          invalid={is(state, "invalid")}
        />
      )}
    </FormField>
  );
}

export const comboboxCell: CatalogRenderer = ({ state, variant, t }) => {
  const list = variant.list ?? "plain";
  return variant.mode === "multiple" ? (
    <MultipleComboboxCell state={state} list={list} t={t} />
  ) : (
    <SingleComboboxCell state={state} list={list} t={t} />
  );
};
