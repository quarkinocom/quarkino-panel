/**
 * `formatNumberWords`: a table of exact spellings in both languages,
 * and a round trip that reads the words back with a parser written here.
 *
 * The parser is deliberately the simplest one that can read this vocabulary.
 * If the formatter drops an «و», repeats a scale or spells two numbers the same
 * way, the round trip disagrees, and it does so over every value in a range
 * rather than only over the rows somebody thought to write down.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { formatNumberWords } from "../../src/lib/format.ts";

/** Invisible in source, so named. */
const ZWNJ = String.fromCharCode(0x200c);

const fa = (n: number | bigint) => formatNumberWords(n, { locale: "fa" });
const en = (n: number | bigint) => formatNumberWords(n, { locale: "en" });

test("Persian spellings", () => {
  const table: [number | bigint, string][] = [
    [0, "صفر"],
    [7, "هفت"],
    [15, "پانزده"],
    [20, "بیست"],
    [21, "بیست و یک"],
    [100, "صد"],
    [105, "صد و پنج"],
    [999, "نهصد و نود و نه"],
    [1000, "هزار"],
    [1001, "هزار و یک"],
    [2000, "دو هزار"],
    [21_000, "بیست و یک هزار"],
    [1_000_000, "یک میلیون"],
    [1_001_000, "یک میلیون و هزار"],
    [1_250_000, "یک میلیون و دویست و پنجاه هزار"],
    [1_000_000_000, "یک میلیارد"],
    [-42, "منفی چهل و دو"],
    [-0, "صفر"],
    [12.5, "دوازده و پنج دهم"],
    [12.05, "دوازده و پنج صدم"],
    [0.25, "بیست و پنج صدم"],
    [-0.5, "منفی پنج دهم"],
    [3.125, "سه و صد و بیست و پنج هزارم"],
    [0.0001, `یک ده${ZWNJ}هزارم`],
    [2.5e-6, `بیست و پنج ده${ZWNJ}میلیونم`],
    [4.0, "چهار"],
    [
      Number.MAX_SAFE_INTEGER,
      "نه کوادریلیون و هفت تریلیون و صد و نود و نه میلیارد و دویست و پنجاه و چهار میلیون و هفتصد و چهل هزار و نهصد و نود و یک",
    ],
    [BigInt(10) ** BigInt(21), "یک سکستیلیون"],
  ];
  for (const [value, words] of table) assert.equal(fa(value), words, `fa ${value}`);
});

test("English spellings", () => {
  const table: [number | bigint, string][] = [
    [0, "zero"],
    [13, "thirteen"],
    [40, "forty"],
    [45, "forty-five"],
    [100, "one hundred"],
    [123, "one hundred twenty-three"],
    [1000, "one thousand"],
    [1001, "one thousand one"],
    [1_000_000, "one million"],
    [1_250_000, "one million two hundred fifty thousand"],
    [-42, "minus forty-two"],
    [12.5, "twelve point five"],
    [0.25, "zero point two five"],
    [12.05, "twelve point zero five"],
    [
      Number.MAX_SAFE_INTEGER,
      "nine quadrillion seven trillion one hundred ninety-nine billion two hundred fifty-four million seven hundred forty thousand nine hundred ninety-one",
    ],
  ];
  for (const [value, words] of table) assert.equal(en(value), words, `en ${value}`);
});

test("a locale is a language tag, and one with no words is refused", () => {
  assert.equal(formatNumberWords(3, { locale: "fa-IR" }), "سه");
  assert.equal(formatNumberWords(3, { locale: "en-GB" }), "three");
  assert.throws(() => formatNumberWords(3, { locale: "de" }), RangeError);
});

test("what cannot be said exactly is refused, not guessed", () => {
  assert.throws(() => fa(Number.NaN), RangeError);
  assert.throws(() => fa(Number.POSITIVE_INFINITY), RangeError);
  assert.throws(() => fa(BigInt(10) ** BigInt(24)), RangeError);
  assert.doesNotThrow(() => fa(BigInt(10) ** BigInt(24) - BigInt(1)));
});

// The round trip ---------------------------------------------------------

const FA_VALUES: Record<string, number> = {
  صفر: 0,
  یک: 1,
  دو: 2,
  سه: 3,
  چهار: 4,
  پنج: 5,
  شش: 6,
  هفت: 7,
  هشت: 8,
  نه: 9,
  ده: 10,
  یازده: 11,
  دوازده: 12,
  سیزده: 13,
  چهارده: 14,
  پانزده: 15,
  شانزده: 16,
  هفده: 17,
  هجده: 18,
  نوزده: 19,
  بیست: 20,
  سی: 30,
  چهل: 40,
  پنجاه: 50,
  شصت: 60,
  هفتاد: 70,
  هشتاد: 80,
  نود: 90,
  صد: 100,
  دویست: 200,
  سیصد: 300,
  چهارصد: 400,
  پانصد: 500,
  ششصد: 600,
  هفتصد: 700,
  هشتصد: 800,
  نهصد: 900,
};
const FA_SCALES: Record<string, bigint> = {
  هزار: BigInt(10) ** BigInt(3),
  میلیون: BigInt(10) ** BigInt(6),
  میلیارد: BigInt(10) ** BigInt(9),
  تریلیون: BigInt(10) ** BigInt(12),
  کوادریلیون: BigInt(10) ** BigInt(15),
  کوینتیلیون: BigInt(10) ** BigInt(18),
  سکستیلیون: BigInt(10) ** BigInt(21),
};

/** Reads a Persian integer back: groups joined by «و», each closed by a scale word. */
function readFa(words: string): bigint {
  let negative = false;
  if (words.startsWith("منفی ")) {
    negative = true;
    words = words.slice(5);
  }
  let total = BigInt(0);
  let group = BigInt(0);
  for (const token of words.split(" ").filter((t) => t !== "و")) {
    if (token in FA_SCALES) {
      total += (group || BigInt(1)) * FA_SCALES[token]!;
      group = BigInt(0);
    } else {
      const value = FA_VALUES[token];
      assert.ok(value !== undefined, `unknown word «${token}» in «${words}»`);
      group += BigInt(value);
    }
  }
  total += group;
  return negative ? -total : total;
}

const EN_VALUES: Record<string, number> = Object.fromEntries(
  [
    "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen",
  ]
    .flatMap((line) => line.split(" "))
    .map((word, index) => [word, index]),
);
Object.assign(EN_VALUES, {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
});
const EN_SCALES: Record<string, bigint> = {
  thousand: BigInt(10) ** BigInt(3),
  million: BigInt(10) ** BigInt(6),
  billion: BigInt(10) ** BigInt(9),
  trillion: BigInt(10) ** BigInt(12),
  quadrillion: BigInt(10) ** BigInt(15),
  quintillion: BigInt(10) ** BigInt(18),
  sextillion: BigInt(10) ** BigInt(21),
};

function readEn(words: string): bigint {
  let negative = false;
  if (words.startsWith("minus ")) {
    negative = true;
    words = words.slice(6);
  }
  let total = BigInt(0);
  let group = BigInt(0);
  for (const token of words.split(/[ -]/)) {
    if (token === "hundred") group *= BigInt(100);
    else if (token in EN_SCALES) {
      total += group * EN_SCALES[token]!;
      group = BigInt(0);
    } else {
      const value = EN_VALUES[token];
      assert.ok(value !== undefined, `unknown word "${token}" in "${words}"`);
      group += BigInt(value);
    }
  }
  total += group;
  return negative ? -total : total;
}

test("every integer from -1,200 to 25,000 reads back as itself, in both languages", () => {
  const seen = { fa: new Set<string>(), en: new Set<string>() };
  for (let n = -1200; n <= 25_000; n++) {
    const persian = fa(n);
    const english = en(n);
    assert.equal(readFa(persian), BigInt(n), `fa ${n}: «${persian}»`);
    assert.equal(readEn(english), BigInt(n), `en ${n}: "${english}"`);
    seen.fa.add(persian);
    seen.en.add(english);
  }
  // No two numbers share a spelling.
  assert.equal(seen.fa.size, 26_201);
  assert.equal(seen.en.size, 26_201);
});

test("large values read back exactly, including past the safe integers as bigint", () => {
  const values = [
    BigInt(1_000_000),
    BigInt(1_001_000),
    BigInt(1_000_001),
    BigInt(987_654_321_012),
    BigInt(Number.MAX_SAFE_INTEGER),
    BigInt(10) ** BigInt(21) + BigInt(7),
    BigInt(10) ** BigInt(24) - BigInt(1),
    -(BigInt(10) ** BigInt(18)) - BigInt(3),
  ];
  for (const value of values) {
    assert.equal(readFa(fa(value)), value, `fa ${value}`);
    assert.equal(readEn(en(value)), value, `en ${value}`);
  }
});
