import { Bookmark, Flag, Star } from "lucide-react";
import * as React from "react";

import { Avatar } from "@/components/ui/avatar";
import {
  Checkbox,
  checkboxTones,
  type CheckboxAppearance,
  type CheckboxTone,
} from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { asField, cycle, is, type CatalogRenderer, type RenderArgs } from "../cell-kit";
import { sampleRows } from "../fixtures";

/**
 * A word for each tone, out of the catalogue's existing status vocabulary
 * rather than six new keys.
 *
 * They read as a severity filter, which is what the source this came from was
 * actually building — and it is the case that proves the point in
 * `whenNotToUse`: the operator is reading "Failed", not the red.
 */
const TONE_LABEL_KEYS: Record<CheckboxTone, string> = {
  primary: "active",
  neutral: "tone-neutral",
  info: "tone-info",
  success: "tone-success",
  warning: "tone-warning",
  danger: "tone-danger",
};

/**
 * Three glyphs, cycled across the six tones.
 *
 * Outline off, filled on — a *shape* difference, so the control still says
 * on-or-off to somebody who cannot see the colour. Filling with `currentColor`
 * is what lets the tone reach the glyph without a second colour prop.
 */
const ICON_KEYS = ["starred", "flagged", "pinned"] as const;
const ICONS = [Star, Flag, Bookmark];

function IconPair(index: number) {
  const Glyph = cycle(ICONS, index);
  return {
    icon: <Glyph className="size-5" aria-hidden="true" />,
    checkedIcon: <Glyph className="size-5" fill="currentColor" aria-hidden="true" />,
  };
}

interface OneProps {
  appearance: CheckboxAppearance;
  tone: CheckboxTone;
  index: number;
  label: string;
  checked?: boolean | "indeterminate";
  disabled?: boolean;
  /** Sits under a FormField, so the label is outside and must not repeat inside. */
  named?: boolean;
}

function One({ appearance, tone, index, label, checked, disabled, named }: OneProps) {
  const [on, setOn] = React.useState<boolean | "indeterminate">(checked ?? false);
  const shared = {
    tone,
    checked: on,
    onCheckedChange: (next: boolean) => setOn(next),
    disabled,
  } as const;

  if (appearance === "icon") {
    return (
      <Checkbox
        appearance="icon"
        {...shared}
        {...IconPair(index)}
        aria-label={named ? label : undefined}
      >
        {named ? undefined : label}
      </Checkbox>
    );
  }

  if (appearance === "card") {
    return (
      <Checkbox appearance="card" {...shared}>
        <span className="flex min-w-0 items-center gap-3">
          {/* Decorative: the label beside it is the name, and a card's
              accessible name is every string in it. */}
          <Avatar name={label} size="small" decorative />
          <span className="text-theme-sm text-foreground min-w-0 font-medium">{label}</span>
        </span>
      </Checkbox>
    );
  }

  return <Checkbox {...shared} aria-label={label} />;
}

function CheckboxCell({ state, variant, t }: RenderArgs) {
  const appearance = (variant.appearance ?? "box") as CheckboxAppearance;
  const disabled = is(state, "disabled");

  // Three states are about the *field* rather than the control, and a message
  // has to land somewhere — so those render one associated control instead of
  // a row of six, which is also the only honest way to show an error.
  if (is(state, "filled", "invalid", "required")) {
    return (
      <FormField label={t("active")} {...asField(state, t)}>
        <One
          appearance={appearance}
          tone="primary"
          index={0}
          label={t("active")}
          checked={is(state, "filled")}
          named
        />
      </FormField>
    );
  }

  // `overflow` is a real state again. It used to be declared not-applicable,
  // and for a bare square that was true — the value has no length. `icon` and
  // `card` carry content of their own, and the longest name this base will ever
  // be handed has to wrap inside the control rather than push the page sideways.
  if (is(state, "overflow")) {
    return appearance === "box" ? (
      <FormField label={t("long-label")}>
        <One appearance="box" tone="primary" index={0} label={t("long-label")} checked named />
      </FormField>
    ) : (
      <One appearance={appearance} tone="primary" index={0} label={t("long-record")} checked />
    );
  }

  // Every tone in the resting state; two of them everywhere else. Six copies of
  // a hover cell says nothing a pair does not, and the page is long enough.
  const tones: readonly CheckboxTone[] = is(state, "default")
    ? checkboxTones
    : (["primary", "danger"] as const);

  return (
    <div
      className={
        appearance === "card"
          ? "flex w-full flex-col gap-2"
          : // 32px on **both** axes, not the 16 and 12 this started at. On a
            // coarse pointer each control grows an invisible 44px target — 12px
            // past its own edge on every side — so neighbours 16px apart had
            // overlapping targets. `responsive` asks for 8px clear between
            // adjacent ones: 24 for the two expanders plus 8 is 32.
            //
            // The row axis was the obvious half. The wrap axis was not, and it
            // was worse: at 375px the six tones wrap, the rows were 12px apart,
            // and a tap 8px *below* one box was answered by the box in the row
            // beneath it. Only a phone-sized viewport with the hit testing read
            // back showed it.
            "flex flex-wrap items-center gap-8"
      }
    >
      {tones.map((tone, index) => (
        <One
          key={tone}
          appearance={appearance}
          tone={tone}
          index={index}
          label={
            appearance === "card"
              ? cycle(sampleRows, index).name
              : appearance === "icon"
                ? t(cycle(ICON_KEYS, index))
                : t(TONE_LABEL_KEYS[tone])
          }
          checked
          disabled={disabled}
        />
      ))}
      {/* Off and indeterminate belong beside the tones: the square is the only
          appearance that can draw a third state, and select-all is what it is
          for. */}
      {appearance === "box" ? (
        <>
          <One appearance="box" tone="primary" index={0} label={t("notes")} disabled={disabled} />
          <One
            appearance="box"
            tone="primary"
            index={0}
            label={t("status")}
            checked="indeterminate"
            disabled={disabled}
          />
        </>
      ) : null}
    </div>
  );
}

export const checkboxCell: CatalogRenderer = (args) => <CheckboxCell {...args} />;
