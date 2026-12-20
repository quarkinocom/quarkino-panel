"use client";

import Link from "next/link";
import * as React from "react";

import Button from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";
import Image from "next/image";

/**
 * The chrome both auth screens draw, written once.
 *
 * `SignInForm` and `SignUpForm` carried it **byte for byte twice**: the back
 * link, the heading pair, the two provider buttons and the rule with a word on
 * it. Twenty-six raw colour utilities in each file, and the provider button —
 * eight of them, plus its own `rounded-control` and padding — written out
 * **four times** across the two.
 *
 * That is `ICON_HALO`'s situation on the two routes both forks inherit and
 * neither deletes, and the drift had already started: nothing here is a
 * `Button`, so none of it had the panel's focus ring, its coarse-pointer floor
 * or the hover colour that was corrected.
 */

/** Back out of the auth screens. Its chevron flips; a `<` means *back*, not *left*. */
export function AuthBackLink({ label }: { label: string }) {
  return (
    <div className="mx-auto mb-5 w-full max-w-md sm:pt-10">
      <Button asChild variant="ghost" size="sm">
        <Link href="/">
          <ChevronLeft className="rtl:rotate-180" />
          {label}
        </Link>
      </Button>
    </div>
  );
}

/**
 * The page's own heading and its one line of context.
 *
 * `<h1>`, because this is the whole page — the auth routes have no shell above
 * them to own the level.
 */
export function AuthHeading({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-5 sm:mb-8">
      <h1 className="text-title-sm sm:text-title-md text-foreground mb-2 font-semibold">{title}</h1>
      <p className="text-foreground-muted text-sm">{description}</p>
    </div>
  );
}

/**
 * The mark X uses for itself.
 *
 * A brand mark, so it is `fill-current` rather than a token and it stays beside
 * the screen that draws it — `payment-mark.tsx` records the same bargain.
 */
function XMark() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="21"
      height="20"
      viewBox="0 0 21 20"
      fill="none"
      className="fill-current"
    >
      <path d="M15.6705 1.875H18.4272L12.4047 8.75833L19.4897 18.125H13.9422L9.59717 12.4442L4.62554 18.125H1.86721L8.30887 10.7625L1.51221 1.875H7.20054L11.128 7.0675L15.6705 1.875ZM14.703 16.475H16.2305L6.37054 3.43833H4.73137L14.703 16.475Z" />
    </svg>
  );
}

/**
 * Sign in — or up — with somebody else's account.
 *
 * **Quarkino has neither of these providers**, and that is recorded here
 * rather than fixed, because which providers a fork offers is the fork's
 * decision and not this file's. Measured against the spec: Quarkino has
 * `/auth/2fa`, `/auth/2fa/webauthn/options` and
 * OTP, which are a second factor and a second way to sign in rather than a
 * provider. The spec contains neither the word Google nor a provider named X.
 *
 * So these two buttons do nothing today, and the base has a rule about that —
 * `Editor` draws no upload control without `onUploadImage`, and the bell is
 * *absent* where there is no inbox rather than empty. **A control the fork
 * has not wired should be absent, not inert.** Turning that into a seam here
 * means a `providers` declaration in `src/config/`, which is a decision for the
 * owner rather than a tidy-up, so it is written down and left.
 */
export function AuthProviders({ google, x }: { google: string; x: string }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5">
      {/* `type="button"` on both. They stand outside the `<form>` today, so
          nothing submits — and a control whose safety depends on where it
          happens to sit is a control one refactor from posting the form. */}
      <Button type="button" variant="outline" size="sm" className="font-normal">
        {/* Google's mark is four colours that are Google's, not the panel's, so
            it is a file in public/ rather than a component — an asset does not
            re-theme, and a component that carried four hexes would be the
            literal the token gate exists to refuse. */}
        <Image
          src="/images/brand/google.svg"
          alt=""
          width={20}
          height={20}
          unoptimized
          // On screen at every width, so nothing to wait for a scroll for.
          loading="eager"
        />
        {google}
      </Button>
      <Button type="button" variant="outline" size="sm" className="font-normal">
        <XMark />
        {x}
      </Button>
    </div>
  );
}

/** A rule with a word sitting on it. */
export function AuthDivider({ label }: { label: string }) {
  return (
    <div className="relative py-3 sm:py-5">
      <div className="absolute inset-0 flex items-center">
        <div className="border-border w-full border-t" />
      </div>
      <div className="relative flex justify-center text-sm">
        {/* The word sits *on* the rule, so it paints its own ground — and that
            ground is the page's, from a token, rather than a hardcoded white
            with a `dark:` twin. It was `text-gray-400` on `bg-white`:
            **2.57:1**, against a 4.5:1 bar, on the two routes both forks
            inherit. */}
        <span className="bg-background text-foreground-muted p-2 sm:px-5 sm:py-2">{label}</span>
      </div>
    </div>
  );
}
