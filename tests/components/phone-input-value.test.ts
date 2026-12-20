/**
 * The canonical `+<code><national>` shape, held where it lives.
 *
 * The earlier acceptance is that the split, the join and the Persian digit
 * conversion exist in exactly one place — `phone-input-value.ts` — and are
 * tested there. Before the split this logic was private to `PhoneField`, so
 * the only way to hold it was to mount a `SchemaForm`, and nobody did.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  FALLBACK_DIALLING_CODES,
  KEEPS_LEADING_ZERO,
  nationalDigits,
  nationalMask,
  nationalPlaceholder,
  phoneIssue,
  nationalNumber,
  phoneParts,
  phoneValue,
} from "../../src/components/ui/phone-input-value.ts";

test("the fallback list is dialling codes, not countries", () => {
  // The base never names a country; the list the control falls back to is
  // nothing but `+` and digits, which is the shape the select renders and the
  // split relies on.
  assert.ok(FALLBACK_DIALLING_CODES.length > 0);
  for (const code of FALLBACK_DIALLING_CODES) {
    assert.match(code, /^\+\d+$/);
  }
});

test("digits pass through and everything else is dropped", () => {
  assert.equal(nationalDigits("9123456789"), "9123456789");
  assert.equal(nationalDigits("912 345-6789"), "9123456789");
  assert.equal(nationalDigits("ext. 40988"), "40988");
  assert.equal(nationalDigits(""), "");
});

test("both Persian keyboards' digit sets arrive as Latin digits", () => {
  // Extended Arabic-Indic, which `Intl` emits for `fa`.
  assert.equal(nationalDigits("۹۱۲۳۴۵۶۷۸۹"), "9123456789");
  // Arabic-Indic, which some keyboards send.
  assert.equal(nationalDigits("٩١٢٣٤٥٦٧٨٩"), "9123456789");
});

test("the join is code plus digits and nothing between", () => {
  assert.equal(phoneValue("+98", "9123456789"), "+989123456789");
  assert.equal(phoneValue("+44", "20 7946 0958"), "+442079460958");
  assert.equal(phoneValue("+98", "۰۹۱۲"), "+98912");
});

test("no digits means no value — a code alone is not a phone number", () => {
  // It is what an emptied field leaves behind, and storing it would make a
  // blank field a different record from a never-filled one.
  assert.equal(phoneValue("+98", ""), "");
  assert.equal(phoneValue("+98", " - "), "");
});

test("a stored value splits on its declared code", () => {
  assert.deepEqual(phoneParts("+989123456789", FALLBACK_DIALLING_CODES), {
    code: "+98",
    national: "9123456789",
  });
});

test("the longest matching code wins, not the first", () => {
  // A fork may offer `+1` beside a longer code that begins with it; first
  // match would split the longer one's number into the wrong column.
  assert.deepEqual(phoneParts("+1242555", ["+1", "+1242"]), {
    code: "+1242",
    national: "555",
  });
  assert.deepEqual(phoneParts("+1242555", ["+1242", "+1"]), {
    code: "+1242",
    national: "555",
  });
});

test("a value under no declared code keeps its digits and takes the first code", () => {
  // The honest reading of a record written under a different list: the number
  // survives, the `+` belongs to the code control, and the select shows
  // something rather than nothing.
  assert.deepEqual(phoneParts("+33612345678", FALLBACK_DIALLING_CODES), {
    code: FALLBACK_DIALLING_CODES[0],
    national: "33612345678",
  });
  assert.deepEqual(phoneParts("0912345", FALLBACK_DIALLING_CODES), {
    code: FALLBACK_DIALLING_CODES[0],
    national: "0912345",
  });
});

test("an empty value is the first code with nothing after it", () => {
  assert.deepEqual(phoneParts("", FALLBACK_DIALLING_CODES), {
    code: FALLBACK_DIALLING_CODES[0],
    national: "",
  });
});

test("an empty code list stays total instead of throwing", () => {
  // The control never renders this — it falls back before splitting — but a
  // pure function a form may call directly does not get to crash on it.
  assert.deepEqual(phoneParts("+98912", []), { code: "", national: "98912" });
});

test("split and join round-trip a canonical value unchanged", () => {
  for (const stored of ["+989123456789", "+15551234567", "+442079460958"]) {
    const { code, national } = phoneParts(stored, FALLBACK_DIALLING_CODES);
    assert.equal(phoneValue(code, national), stored);
  }
});

/** Latin digits into the Extended Arabic-Indic set a `fa` keyboard sends. */
const persian = (text: string) => text.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]!);

test("every way an Iranian mobile number is written is one record", () => {
  for (const spelling of [
    "09123456789",
    "0912 345 6789",
    "+989123456789",
    "+98 912 345 6789",
    "00989123456789",
    "0098 912 345 6789",
    "9123456789",
  ]) {
    assert.equal(phoneValue("+98", spelling), "+989123456789", spelling);
    assert.equal(phoneValue("+98", persian(spelling)), "+989123456789", `${persian(spelling)}`);
  }
});

test("the trunk 0 is dropped under every fallback code — none of them numbers from 0", () => {
  assert.equal(phoneValue("+44", "020 7946 0958"), "+442079460958");
  assert.equal(phoneValue("+49", "030 123456"), "+4930123456");
  assert.equal(phoneValue("+971", "050 123 4567"), "+971501234567");
  // A North American number never begins with `0`, so there is nothing to
  // drop and nothing is.
  assert.equal(phoneValue("+1", "212 555 0100"), "+12125550100");
});

test("where the 0 is part of the number, it stays", () => {
  assert.ok(KEEPS_LEADING_ZERO.includes("+39"));
  assert.equal(phoneValue("+39", "06 1234 5678"), "+390612345678");
  assert.equal(phoneValue("+39", "+39 06 1234 5678"), "+390612345678");
  assert.equal(phoneValue("+225", "07 12 34 56 78"), "+2250712345678");
});

test("a pasted number under another code keeps its digits rather than losing them", () => {
  // This function cannot move the code select; dropping digits it does not
  // understand would store a stranger's number without a trace.
  assert.equal(nationalNumber("+98", "+44 20 7946 0958"), "442079460958");
});

test("the code's digits with no prefix are dropped only past E.164's fifteen", () => {
  // 98 + 9123456789 is twelve digits: a legal length, and ambiguous, so kept.
  assert.equal(nationalNumber("+98", "989123456789"), "989123456789");
  // Past fifteen it cannot be a number under this code as typed.
  assert.equal(nationalNumber("+98", "98 9123 4567 8901 2"), "9123456789012");
});

test("phoneParts round-trips every value phoneValue produces", () => {
  const nationals = ["9123456789", "02079460958", "0612345678", "12125550100", "5"];
  for (const code of [...FALLBACK_DIALLING_CODES, "+39"]) {
    const codes = [...FALLBACK_DIALLING_CODES, "+39"];
    for (const typed of nationals) {
      const stored = phoneValue(code, typed);
      if (!stored) continue;
      const parts = phoneParts(stored, codes);
      assert.equal(parts.code, code, stored);
      assert.equal(phoneValue(parts.code, parts.national), stored, stored);
    }
  }
});

test("a value stored in an older format heals the next time it is saved", () => {
  const parts = phoneParts("+9809123456789", FALLBACK_DIALLING_CODES);
  assert.deepEqual(parts, { code: "+98", national: "09123456789" });
  assert.equal(phoneValue(parts.code, parts.national), "+989123456789");
});

test("the template follows the digits: a fork's groups, and a trunk 0 with the first", () => {
  assert.equal(nationalMask("912", { code: "+98" }), "### ### #### ####");
  assert.equal(nationalMask("0912", { code: "+98" }), "#### ### #### ####");
  // Italy keeps its leading 0, so it is a digit of the number, not a trunk.
  assert.equal(nationalMask("06", { code: "+39" }), "### ### #### ####");
  assert.equal(nationalMask("20", { code: "+44", grouping: [2, 4, 4] }), "## #### #### ####");
  assert.equal(nationalPlaceholder({ code: "+44", grouping: [2, 4, 4] }), "00 0000 0000");
  // A stored value longer than E.164 allows is drawn whole, not cut short.
  const long = "9".repeat(20);
  assert.equal(nationalMask(long, { code: "+98" }).replace(/ /g, "").length, 20);
});

test("a code with a pattern is held to it; one without, to E.164's lengths", () => {
  const iran = [{ code: "+98", pattern: "^9\\d{9}$" }, "+44"];
  assert.equal(phoneIssue("+989123456789", iran), null);
  assert.deepEqual(phoneIssue("+982123456789", iran), { key: "invalid-phone" });
  assert.equal(phoneIssue("+441234567", iran), null);
  assert.deepEqual(phoneIssue("+4412", iran), { key: "invalid-phone" });
  assert.equal(phoneIssue("", iran), null, "required is the form's question");
  // A pattern this engine cannot compile blocks nobody.
  assert.equal(phoneIssue("+981234567", [{ code: "+98", pattern: "(" }]), null);
});
