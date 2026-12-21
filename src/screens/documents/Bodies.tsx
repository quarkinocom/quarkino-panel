"use client";
import * as React from "react";

import { isLocale, localeDirection, localeNames } from "@/i18n/config";
import { usePage } from "@/lib/pages/PageProvider";

import { inForce, type Document, type Version } from "./documents";

/** A version as people read it: one text per language, each in its own direction. */
export function Bodies({ bodies = {} }: { bodies?: Version["bodies"] }) {
  return (
    <div className="flex flex-col gap-6">
      {Object.entries(bodies).map(([code, text]) => (
        <section key={code} className="flex flex-col gap-2">
          <h3 className="text-theme-sm text-foreground font-medium">
            <bdi>{isLocale(code) ? localeNames[code] : code}</bdi>
          </h3>
          <p
            lang={code}
            dir={isLocale(code) ? localeDirection[code] : "auto"}
            className="text-theme-sm text-foreground leading-prose break-words whitespace-pre-wrap"
          >
            {text}
          </p>
        </section>
      ))}
    </div>
  );
}

export function TextInForce({ record }: { record: Document }) {
  const { reading } = usePage();
  const current = inForce(record);
  return current ? (
    <Bodies bodies={current.bodies} />
  ) : (
    <p className="text-theme-sm text-foreground-muted">{reading.words("nothing-to-read")}</p>
  );
}
