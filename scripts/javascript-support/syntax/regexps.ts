import type { SyntaxFeature } from "./feature.ts";

/** Regular expression literals. */
export const REGEXP_SYNTAX: readonly SyntaxFeature[] = [
  {
    title: "The `v` flag: set operations and properties of strings",
    proposals: ["RegExp v flag with set notation + properties of strings"],
    body: String.raw`return [
  /^[\p{L}--[a-z]]$/v.test("a"),
  /^[\p{L}--[a-z]]$/v.test("é"),
  /^[\w&&\d]$/v.test("7"),
  /^\p{Emoji_Keycap_Sequence}$/v.test("4️⃣"),
  /^[\q{abc|d}x]$/v.test("abc")
];`,
    expected: [false, true, true, true, true]
  },
  {
    title: "Modifiers: `(?i:…)` and `(?-i:…)`",
    proposals: ["RegExp Modifiers"],
    body: 'return [/^a(?i:b)c$/.test("aBc"), /^a(?i:b)c$/.test("ABc"), /^(?-i:a)b$/i.test("aB"), /^(?s:.)$/.test("\\n")];',
    expected: [true, false, true, true]
  },
  {
    title: "Named groups, the same name in two alternatives too",
    proposals: ["RegExp named capture groups", "Duplicate named capture groups"],
    body: String.raw`const day = /(?<year>\d{4})-(?<month>\d\d)|(?<month>\d\d)\/(?<year>\d{4})/;
return [day.exec("2026-12")?.groups?.["year"], day.exec("12/2026")?.groups?.["year"], "aa".replace(/(?<one>a)\k<one>/, "$<one>")];`,
    expected: ["2026", "2026", "a"]
  },
  {
    title: "Lookbehind, `\\p{…}`, the `s`, `d`, `u` and `y` flags",
    proposals: [
      "RegExp Lookbehind Assertions",
      "RegExp Unicode Property Escapes",
      "s (dotAll) flag for regular expressions",
      "RegExp Match Indices"
    ],
    webFeatures: ["regexp"],
    body: String.raw`const sticky = /b/y;
sticky.lastIndex = 1;
return [
  /(?<=\$)\d+/.exec("cost $42")?.[0],
  /(?<!\$)\b\d+/.exec("$42 7")?.[0],
  /^\p{Script=Greek}$/u.test("π"),
  /a.b/s.test("a\nb"),
  /b(c)/d.exec("abc")?.indices?.[1],
  sticky.test("ab")
];`,
    expected: ["42", "7", true, true, [2, 3], true]
  }
];
