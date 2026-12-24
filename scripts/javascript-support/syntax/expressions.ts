import type { SyntaxFeature } from "./feature.ts";

/** Operators, literals and patterns. */
export const EXPRESSION_SYNTAX: readonly SyntaxFeature[] = [
  {
    title: "`&&=`, `||=`, `??=`",
    proposals: ["Logical Assignment Operators"],
    webFeatures: ["logical-assignments"],
    top: `class Lazy {
  #made: string | undefined;
  read() {
    this.#made ??= "made";
    this.#made &&= this.#made + "!";
    return (this.#made ||= "never");
  }
}`,
    body: `const held: { one?: number; two: number } = { two: 2 };
held.one ??= 1;
held.two &&= 3;
held.one ||= 5;
return [held.one, held.two, new Lazy().read()];`,
    expected: [1, 3, "made!"]
  },
  {
    title: "`?.` and `??`",
    proposals: ["Optional Chaining", "Nullish coalescing Operator"],
    webFeatures: ["nullish-coalescing"],
    body: `const held: { list?: number[]; run?: () => number } | undefined = Math.random() > 2 ? undefined : { list: [7] };
const zero: number | null = Number("0");
return [held?.list?.[0], held?.run?.() ?? "none", zero ?? 1];`,
    expected: [7, "none", 0]
  },
  {
    title: "`**` and `**=`",
    proposals: ["Exponentiation operator"],
    webFeatures: ["exponentiation"],
    body: "let power = 2 ** 3 ** 2;\npower **= 1;\nreturn [power, (-2) ** 2];",
    expected: [512, 4]
  },
  {
    title: "Numeric separators, BigInt, binary and octal literals",
    proposals: ["Numeric separators", "BigInt"],
    webFeatures: ["numeric-separators", "bigint"],
    body: "return [1_000_000, 0b1010_0001, 0o17, 0xff_ff, String(123_456n ** 2n), 5n > 4];",
    expected: [1_000_000, 0b1010_0001, 0o17, 0xff_ff, "15241383936", true]
  },
  {
    title: "Rest and spread, of arrays, arguments and objects",
    proposals: ["Rest/Spread Properties"],
    webFeatures: ["spread", "destructuring"],
    body: `const { one, ...others } = { one: 1, two: 2, three: 3 };
const [head = 0, , ...tail] = [undefined, 5, 6, 7];
const { deep: { [String("key")]: renamed = "default" } = {} } = { deep: { key: undefined } } as { deep?: Record<string, string | undefined> };
function count(...given: number[]) {
  return given.length;
}
return [one, { ...others, four: 4 }, head, tail, renamed, count(...tail, 8)];`,
    expected: [
      1,
      {
        two: 2,
        three: 3,
        four: 4
      },
      0,
      [6, 7],
      "default",
      3
    ]
  },
  {
    title: "Template literals, tagged ones with any escape too",
    proposals: ["Lifting template literal restriction"],
    webFeatures: ["template-literals", "unicode-point-escapes"],
    body: [
      "function raw(parts: TemplateStringsArray, ...values: unknown[]) {",
      "  return parts.raw.join('|') + values.join(',') + String(parts[0]);",
      "}",
      'return [raw`\\unicode ${1} \\xerxes`, "\\u{1F600}".length, `a',
      "b`];"
    ].join("\n"),
    expected: [String.raw`\unicode | \xerxes1undefined`, 2, "a\nb"]
  },
  {
    title: "Line and paragraph separators in a string",
    proposals: ["JSON superset"],
    body: 'return "\u2028\u2029".length;',
    expected: 2
  }
];
