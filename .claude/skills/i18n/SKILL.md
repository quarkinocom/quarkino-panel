---
name: i18n
description: How locale works in the base — string extraction, direction as data, formatting, and what a fork chooses. Use when adding user-facing text or anything locale-dependent.
---

# Internationalisation

The panel is **locale-agnostic and bidi-capable**; locales and the default direction are
configuration. No single language is baked in.

This is not speculative generality. Quarkino Core takes a `locale` query parameter on 18
endpoints, exposes an `admin-i18n` tag, and localises `error.message` per request. Its
developer tier can *activate languages as a config action, not a deploy*. A base that cannot
express that cannot serve it.

## How it is wired

`next-intl` 4.14, configured **without i18n routing** — no `/fa/` segment in the URL. This is
an authenticated back office, not an indexable site: a locale prefix on 19 routes and every
future one is churn for a benefit (shareable per-language URLs) nobody here needs. The locale
is a user preference, so it lives in a cookie, falling back to `Accept-Language`.

- `src/i18n/config.ts` — locales, default, direction, display names, and the switcher's
  visibility flag. **This is what a single-locale fork edits.**
- `src/i18n/request.ts` — resolves the locale per request.
- `src/i18n/LocaleProvider.tsx` — the client boundary. It also mounts Radix's
  `DirectionProvider`, so every popper mirrors without call sites flipping `side`/`align`.
- `messages/en.json`, `messages/fa.json` — the catalogues, nested by namespace.

**Messages are passed explicitly** into `NextIntlClientProvider`. They cannot cross a client
boundary implicitly, and the failure is quiet: every `t()` renders its own key instead of the
translation, which looks like a missing-message problem rather than a wiring one.

**Not every namespace goes to every page.** The root layout hands the client the catalogue
without the namespaces in `routeScopedNamespaces` (`src/i18n/config.ts`) — today `screens`,
three quarters of it. A page hands over its own with
`<RouteMessages namespaces={["screens.<id>"]}>`, which lays them over the shell's on the
client (`MergeMessages`). The server renders with the whole catalogue and DOM tests are
given all of it, so a page that forgets shows keys **only in the browser**:
`scripts/check-route-messages.mjs` follows each page's imports and fails one whose list
disagrees with what its screen reads; `--write` corrects it.

## Copy is not data

The single most common mistake in this extraction: placeholder content is not UI copy.

A notification feed's fake names, a demo user's address, an invented tax id — none of that is
translatable text. It is data standing in for a server response, and it belongs in a fixture
or a config module. Translating it produces a Persian catalogue full of American addresses
and a `fa.json` that has to be re-edited every time the fixture changes.

Brand names are the mirror case: *Facebook*, *Instagram*, *X.com* stay as they are in every
locale. They are in the catalogue so the layout can be checked, not so they can be rewritten.

## Rules

- **No user-facing string literal in a component.** Everything goes through the translation
  layer, including error copy, empty states and button verbs.
- **Direction is derived from locale**, set once at the layout root, and read by
  `DirectionProvider`. It is never a per-component prop.
- **Never concatenate translated fragments.** Interpolate into a whole sentence; word order
  differs between languages and a sentence assembled from pieces cannot be translated well.
- **Pluralisation goes through the library's plural rules**, not `n === 1 ? … : …`. Persian
  and English do not agree on plural categories.
- Keys are semantic (`table.empty.title`), not English text used as a key — otherwise fixing
  a typo in the source language churns every translation file.

## Persian voice

The reference locale's copy had no documented voice, and it drifted two ways. It
addressed the operator both formally and familiarly, and it wrote the same ezafe two ways
across the panel. This section is the decision, and `tests/i18n/persian-voice.test.ts`
holds the parts of it a pattern can hold.

**Register: formal and plain.** The operator is addressed in the polite plural, and the
familiar singular never appears. That is the register a Persian reader expects from software.
The Microsoft Persian style guide asks for a friendly tone written in the same plural forms.
Formal is not bureaucratic, though. Write the verb a person would say.

| write | not | why |
|---|---|---|
| ذخیره کنید، دوباره تلاش کنید | ذخیره کن، دوباره تلاش کن | familiar; this is an operator, not a friend |
| است، هستند | می‌باشد، می‌باشند | the officialese form of the same verb |
| برای ذخیره | جهت ذخیره، در راستای ذخیره | «جهت» as *for* is a form-letter tell. As a noun it is fine: کلیدهای جهت‌نما |
| … کنید | … نمایید، اقدام به … نمایید | the same verb dressed up |

**A button is an action noun that names the outcome, not an imperative.** For example:
ذخیره، حذف نما، انصراف، ورود، تلاش دوباره، تنظیم به‌عنوان پیش‌فرض. A sentence that instructs
takes the polite plural: «برای اعمال، عملیات را اجرا کنید.» A button then reads the same
wherever it sits, and a sentence still reads as a sentence.

**Glossary.** One word per act, the same in every screen. `ux`'s rule applies: three words
for one act make a panel untrustworthy.

| act | word | and not |
|---|---|---|
| dismiss a dialog without doing it | انصراف | لغو |
| abort something already running, or its result | لغو، لغوشده | انصراف |
| search | جست‌وجو | جستجو |
| try again | تلاش دوباره (button) · دوباره تلاش کنید (sentence) | تلاش مجدد |
| confirm | تأیید | تایید |
| sign in, sign out, sign up | ورود، خروج، ثبت‌نام | لاگین |
| upload, download | بارگذاری، بارگیری | آپلود، دانلود |
| arrow keys | کلیدهای جهت‌نما | کلیدهای جهت |

**Counting.** A noun after a number is singular: «۳ مورد», never «۳ موردها». Persian's ICU
plural has only `other`, so the `fa` message is one branch, `{count, plural, other {# مورد}}`.
The number is a typed argument (`{n, number}`), so the formatter writes the digits.
Only a figure that is part of prose (سرتیتر ۱، ۹+) is written into the copy, and then in
Persian digits.

**Tone on a bad day.** An error says what happened and what to do next, with no «!» and no
apology in its place. «لطفاً» appears at most once in a message, and only where the panel is
actually asking a favour. It never goes on an error, where it reads as sarcasm.

**Orthography, from the Academy's دستور خط.**

- A zero-width non-joiner, never a space and never nothing: می‌شود، نمی‌توان، بزرگ‌تر،
  ذخیره‌شده. The Academy lets the plural «ها» be written attached or with a non-joiner. New
  copy uses the non-joiner (نما‌ها), which is already the panel's form 87 times to 29.
- **The ezafe after a silent «ه» is «هٔ»**: صفحهٔ بعد، همهٔ رکوردها، ذخیرهٔ تغییرات. The
  Academy prescribes this form. The panel had «ه‌ی» 53 times and «هٔ» 21 times, and now has
  one form. After a silent «ه» the indefinite is «ه‌ای» (نامه‌ای), which is a different word.
- Hamza where the Academy writes it: تأیید، تأثیر، تأخیر، مسئله، لطفاً.
- Persian letters, never Arabic: ی (U+06CC) and ک (U+06A9). The Arabic ي and ك look alike
  and break search, sort and a pasted value.
- Persian punctuation: ، ؛ ؟ and «گیومه». A Latin run inside the sentence (a file name, a
  key, `https://`) keeps its own.
- A percentage goes through `formatPercent`, which writes ٪ in its place. It is never typed
  into the copy.

**Holidays are data, never a table.** The Jalali calendar's arithmetic is ICU's (see
`calendar.ts`), but the official holidays are not arithmetic. The lunar ones move against the
solar year, and the list is announced each year. A table in the base would be right for one
year and wrong after that, with nothing to tell anyone. A fork that marks holidays reads them
from its backend or a published feed, as data with a date range.

## Formatting

One formatter module owns numbers, currency, dates and relative times. Call sites never touch
`Intl` directly and never hand-roll a digit substitution.

**A figure a person scans is shortened; a figure they audit is not.** `formatCompactNumber`
and `formatCompactCurrency` give `$20K` and `۲۰ هزار` — the locale decides whether the
abbreviation is a letter or a word, so nothing here carries a table of suffixes. The
`NumberValue` primitive pairs the two: compact on screen, exact as the accessible name and
the hover title, so nobody has to choose. Use the full form where the exact figure *is* the
content — an invoice line, a balance, a value someone will type back in.

### `Intl` is not the same on both sides of a render

Two of its outputs differ between the server's ICU and the browser's, and both were found
here as hydration mismatches with nothing visibly wrong in the source:

| | Node 22 / ICU 76 | Node 24 / ICU 78.3 | Chrome 148 |
|---|---|---|---|
| `formatRange`, `en` | `Aug 24<U+2009>–<U+2009>30` — thin spaces | **same, thin spaces** | ordinary spaces |
| compact currency, `fa` | `۲۰ هزار $` | **`‎$ ۲۰ هزار` — now agrees** | `‎$ ۲۰ هزار` |

The middle column was measured on the upgrade to Node 24 rather than assumed, and it says two
different things. The date divergence **did not move** — the policy is still doing work every
render. The currency divergence **closed**: ICU 78 places the symbol where Chrome does. Both
policies stay, because each removes a *class* of fault rather than the instance that exposed
it; a rule kept only while the two builds happen to disagree is a rule that disappears on the
day somebody upgrades and nobody notices.

So the formatter states policies about its own output rather than passing `Intl` through:
**a date it returns contains only ordinary spaces**, and **compact money takes the currency's
placement from the full format**, which the two builds do agree on byte for byte. Numbers keep
their own spaces — a no-break space in `۲۰ هزار` is what stops the number wrapping away from
its unit. `tests/lib/format.test.ts` holds both.

### An instant has a zone; a day does not

**`formatDate`, `formatDateTime`, `formatTime` present an instant in `defaultTimeZone`** from
`src/i18n/config.ts` — the one zone constant, which next-intl reads too, so every date on a
screen agrees (until then `format.ts` had a second one). **`formatDay` and
`formatDayRange` present a calendar day in no zone at all**: `src/lib/calendar.ts` builds a day
as its UTC midnight, and in a zone west of Greenwich that is the evening before. What a date
picker chose, an ISO `YYYY-MM-DD` a record stores, a week on a chart axis — `formatDay`. A time
of day a picker chose is a clock reading, and `TimePicker` formats it in UTC for the same
reason. "Today" and "which day is this instant" are `todayIn()` and `isoDayIn()`, asked in the
configured zone. Stored values stay ISO and UTC; only presentation moves.

Backend-supplied strings are already localised by the server (Quarkino localises
`error.message`); do not re-translate them, and do not fall back to a client string that
contradicts the server's.

## What a fork decides

- Which locales are active, and the default.
- Whether the language switcher is visible at all (a single-locale fork should not ship one).
- The calendar system its default locale implies.
- The time zone instants are shown in — `defaultTimeZone`, an IANA name, never an offset.

The base ships the machinery, one complete locale as reference, and no assumption about
which one wins.

## Related

- Digits, calendars and mirroring: `a11y-rtl`. Copy voice: `ux`.
- Guidance copy, which is authored as content rather than in components: `help-and-onboarding`.
