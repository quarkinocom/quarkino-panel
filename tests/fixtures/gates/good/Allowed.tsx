// Everything that looks like a violation and is not.
//
// Both of this repo's false positives are here: `right-click-here` is a message
// key, not an inset utility, and `=> Promise<Option[]>` is a return type, not
// element text with `Promise` in it. Each was a build failure once.
import { useTranslations } from "next-intl";
import * as React from "react";

import { Kbd } from "@/components/ui/kbd";

const MAX_ROWS = 100;

interface Option {
  value: string;
}

type Fetcher = (query: string) => Promise<Option[]>;

// A doc comment is not a screen: toast({ title: "Published" }) is teaching the
// rule, not breaking it. Nor is a physical word in prose — right-to-left, and
// margin-left — a physical utility.
export default function Allowed({ load }: { load: Fetcher }) {
  const t = useTranslations("catalog");
  void load;

  // The inherited modal reached z-99999 before the layering scale existed —
  // a sentence about the rule, not a violation of it.
  //
  // DOM key names, chosen by direction and never rendered. The ternary rule
  // reported this pair until it was scoped to JSX expression containers.
  const rtl = false;
  const grow = rtl ? "ArrowLeft" : "ArrowRight";
  void grow;

  // A comparison followed later by a generic reads as `>` text `<`, which is
  // indistinguishable from an element with text in it by looking at the
  // brackets alone. The statement terminator between them is what says it is
  // code.
  const virtualise = grow.length > MAX_ROWS;
  const scroller = React.useRef<HTMLDivElement>(null);
  void virtualise;
  void scroller;

  return (
    <div className="z-modal rounded-s-control fixed start-0 ms-4 pe-2 text-start">
      {/* left-1/2 with a symmetric translate is a centring idiom: correct in
          both directions, and broken by "fixing" it. */}
      <span className="absolute left-1/2 -translate-x-1/2">{t("right-click-here")}</span>
      <p className="text-theme-sm ps-2">{t("summary")}</p>
      <button aria-label={t("close")} className="z-raised" />
      {/* The legend on a physical key, which is not language: a Persian
          keyboard also says Enter, and translating it would name a key that is
          not on the board. Scoped to `<kbd>` — the same word in a sentence is
          still an offence, which the bad fixture proves. */}
      <kbd dir="ltr">Enter</kbd>
      {/* Prose naming a stock scale is not a violation — this comment says
          bg-emerald-500 and text-amber-300 on purpose, because a rule that
          flags its own explanation is a rule people delete the explanation
          from. */}
      {/* A scale globals.css *does* declare is this repo's own and re-themes
          with it. The stock-palette rule must not report these. */}
      <span className="dark:bg-gray-dark bg-gray-100 text-gray-500" />
      {/* And the component that renders one. It exists because a chord is not
          language, so a rule exempting the element and reporting the component
          would have taught people to stop reaching for the component. */}
      <Kbd>Ctrl+Shift+S</Kbd>
    </div>
  );
}

// Two things the boundary rule must not report: a module whose name merely
// starts the same way, and a comment that names the real one. `@/lib/api` is
// written here on purpose — a checker that reads its own explanation is a
// checker nobody keeps.
import { formatNumber } from "@/lib/format";
export const shown = formatNumber(1, { locale: "en" });

// The normalised layer is what a component is supposed to use. Forbidding it
// would forbid the thing the adapter exists to offer.
import type { AppError } from "@/lib/api/app-error";
export type Failure = AppError;

// Three ways a namespace is read that a naive scan misses, and each of them
// was a wrong answer once. `getTranslations` is the server form — leaving it
// out reported four live namespaces as dead. A template resolves to a prefix,
// so `tone-success` counts as read without being spelled. And a `t` handed to
// another function takes its keys out of this file entirely, which is what the
// catalogue does seventy-nine times: the namespace is live and its keys are
// unknowable, and saying so is better than guessing either way.
import { getTranslations } from "next-intl/server";

export async function serverHeading() {
  const ts = await getTranslations({ locale: "en", namespace: "server-side" });
  return ts("title");
}

export function RuntimeKey(tone: "success" | "danger") {
  const tt = useTranslations("built-at-runtime");
  return tt(`tone-${tone}`);
}

export function HandsItAlong(render: (read: (key: string) => string) => string) {
  const th = useTranslations("handed-along");
  return render(th);
}

// The same namespace bound twice under the same name, which is what a file
// holding a component and the card it renders looks like. It is not the `t`
// handed along above: nothing leaves this file, and every key is spelled out.
// The scanner must still be able to check `catalog` key by key.
export function AlsoCatalogue() {
  const t = useTranslations("catalog");
  return <span>{t("summary")}</span>;
}

// Words that contain "brand" and paint nothing. The rule is about a utility
// ending in a scale step, not about the letters — a message key called
// `brand-voice` and a variable called `brandName` were both plausible false
// positives before the pattern was anchored.
export const brandSafe = (
  <div className="bg-primary hover:bg-primary-hover text-primary-strong focus:border-ring">
    <span data-key="brand-voice" title="brandName" />
  </div>
);

// A file input's accept attribute, which contains a slash and a star and is
// not a comment. The scanner's first stripper read it as one and swallowed
// every `t(…)` call after it, then reported the swallowed keys as dead — a
// false negative in a gate whose job is deciding what to delete.
export function Uploads() {
  const tu = useTranslations("built-at-runtime");
  return (
    <>
      <input type="file" accept="image/*" />
      <input type="file" accept="video/*" />
      <span>{tu("tone-success")}</span>
    </>
  );
}

// Prop defaults that are not language, which is most of them. Every one of
// these is in `src/` today and the parameter-default rule must report none:
// a class string and a CSS declaration (both matched #122's own sweep and
// were not defects), four token values, and a phone format.
//
// The format is the deliberate one. `+1 (555) 000-0000` is a product decision
// rather than a sentence — #122 took it out by hand — and a rule wide enough
// to catch it would report every format string in the repo.
export function Defaults({
  wordmarkClassName = "text-lg text-gray-900 dark:text-white/90",
  style = "text-align: start",
  size = "medium",
  aspectRatio = "16:9",
  separator = "chevron",
  scope = "me",
  placeholder = "+1 (555) 000-0000",
  // `context` ends in the letters "text", and `wordmarkClassName` ends in the
  // letters "name". Matching the substring the way the attribute rule does
  // would have read both as carrying words.
  context = "Root",
}: Record<string, string>) {
  return (
    <span
      className={wordmarkClassName}
      data-style={style}
      data-size={size}
      data-ratio={aspectRatio}
      data-separator={separator}
      data-scope={scope}
      data-placeholder={placeholder}
      data-context={context}
    />
  );
}

// A call taking an object literal, not a parameter list — the shape the walker
// has to tell apart from one. Nothing here is a default.
export const configured = describeIt({ label: "brand-voice", tone: "primary" });
function describeIt(config: { label: string; tone: string }) {
  return config.label + config.tone;
}
