// The previews read colors and numbers in TypeScript, the style engine in Rust: one table of cases asked of both
import assert from "node:assert/strict";
import { test } from "node:test";

import { flushSchema } from "#src/native-addon/exports.js";
import { runtimeAddon } from "#src/native-addon/index.js";

import { parseColor } from "./colors/color.ts";
import { NAMED_COLORS } from "./colors/named-colors.ts";
import { lengthOf } from "./numbers/math.ts";

const BYTE = 255;

/** What the engine tells the host of a property's value on an element that has no other style. */
function engineValues({ property, values }: { property: string; values: readonly string[] }) {
  const engine = new (runtimeAddon().StyleEngine)();
  const rules = values.map((value, index) => `.c${index} { ${property}: ${value} }`);
  engine.setStylesheet("parity.css", rules.join("\n"));
  engine.apply(
    JSON.stringify([
      ...values.flatMap((_value, index) => [
        {
          op: "create",
          id: index,
          tag: "label"
        },
        {
          op: "set",
          id: index,
          name: "class",
          value: `c${index}`
        }
      ]),
      {
        op: "surface",
        surface: "tool",
        children: values.map((_value, index) => index)
      }
    ])
  );
  const styles = new Map(flushSchema.parse(engine.flush()).styles.map(({ id, style }) => [id, style]));
  return values.map((_value, index) => {
    const style: Record<string, unknown> = JSON.parse(styles.get(index) ?? "{}");
    const [answer] = Object.values(style);
    return answer;
  });
}

const COLORS = [
  "#f80",
  "#ff880080",
  "rgb(255 128 0 / 50%)",
  "rgba(100%, 50%, 0%, 0.5)",
  "rgb(none 20 40)",
  "rgb(calc(255 / 2) 0 0)",
  "hsl(120 100 50)",
  "hsl(-120 100% 50%)",
  "hsl(0.5turn 100% 50%)",
  "hsl(3.5rad 60% 40% / 0.25)",
  "hsla(200grad, 100%, 50%, 1)",
  "hsl(none 100% 50%)",
  "hwb(194 0% 0%)",
  "hwb(90 60% 60%)",
  "lab(50% 40 59.5)",
  "lch(52.2% 72.2 50)",
  "oklab(40.1% 0.1143 0.045)",
  "oklch(40% .26 33)",
  "oklch(70% .1 200 / 60%)",
  "color(srgb 1 0.5 0)",
  "color(srgb-linear 0.2 0.5 0.1)",
  "color(display-p3 0.8 .5 0.2)",
  "color(a98-rgb 0.4 0.5 0.3)",
  "color(prophoto-rgb 0.4 0.5 0.3)",
  "color(rec2020 0.4 0.5 0.3)",
  "color(xyz 0.2 0.3 0.4)",
  "color(xyz-d50 0.2 0.3 0.4)",
  "color-mix(in oklab, red, blue)",
  "color-mix(red, blue)",
  "color-mix(in oklab, red, blue, green)",
  "color-mix(in srgb, red 30%, transparent)",
  "color-mix(in oklch longer hue, red, blue 20%)",
  "color-mix(in hsl decreasing hue, red 20%, blue 30%)",
  "color-mix(in lch, white, blue)",
  "rgb(from red r g b)",
  "rgb(from #336699 calc(r / 2) g b / 50%)",
  "oklch(from red l c calc(h + 180))",
  "hsl(from rebeccapurple h s calc(l + 20))",
  "color(from orange srgb r g b / alpha)",
  "alpha(from red / 40%)",
  "contrast-color(navy)",
  "contrast-color(yellow)",
  "light-dark(white, black)"
];

test("a color is what the style engine reads", () => {
  const answers = engineValues({
    property: "color",
    values: COLORS
  });
  for (const [index, text] of COLORS.entries()) {
    const channels = parseColor(text);
    const [red, green, blue, alpha] = (channels ?? []).map(channel => Math.round(channel));
    const written = [red, green, blue, Math.round((channels?.[3] ?? 0) * BYTE)];
    const answer = parseColor(String(answers[index]));
    const expected = answer?.map((channel, place) => (place === 3 ? Math.round(channel * BYTE) : channel));
    assert.ok(alpha !== undefined && expected !== undefined, `${text}: ${String(answers[index])}`);
    const isSame = written.every((channel, place) => Math.abs((channel ?? 0) - (expected[place] ?? 0)) <= 1);
    assert.ok(isSame, `${text}: ${written.join(" ")} here, ${expected.join(" ")} in the engine`);
  }
});

test("a named color is the style engine's", () => {
  const names = Object.keys(NAMED_COLORS);
  assert.deepEqual(
    engineValues({
      property: "color",
      values: names
    }),
    Object.values(NAMED_COLORS)
  );
});

const LENGTHS = [
  "4px",
  "1in",
  "2.54cm",
  "25.4mm",
  "12pt",
  "1pc",
  "calc(1px * 4)",
  "calc(2px + 3 * 4px)",
  "calc((1px + 2px) * 3)",
  "calc(10px / 4)",
  "min(4px, 1in)",
  "max(4px, 1pt)",
  "clamp(2px, 10px, 6px)",
  "clamp(none, 10px, 6px)",
  "round(up, 13px, 5px)",
  "round(13px, 5px)",
  "mod(18px, 5px)",
  "rem(18px, 5px)",
  "hypot(3px, 4px)",
  "abs(4px)",
  "calc(10px * sin(30deg))",
  "calc(1px * pow(2, 3))",
  "calc(1px * sqrt(16))",
  "calc(1px * log(8, 2))",
  "calc(4px * progress(15, 10, 20))",
  "calc(10px * (10px / 40px))",
  "calc(1px * tan(0.125turn))",
  "calc(pi * 1px)"
];

test("a length is what the style engine makes of it", () => {
  const answers = engineValues({
    property: "width",
    values: LENGTHS
  });
  for (const [index, text] of LENGTHS.entries()) {
    const answer = Number.parseFloat(String(answers[index]));
    assert.ok(Math.abs((lengthOf({ text }) ?? Number.NaN) - answer) < 0.01, `${text}: ${String(answers[index])}`);
  }
});
