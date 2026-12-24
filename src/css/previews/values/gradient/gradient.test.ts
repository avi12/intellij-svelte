import assert from "node:assert/strict";
import { test } from "node:test";

import { valuePicture } from "#src/css/previews/values/picture.js";

/** The markup of a background's picture, or "none". */
function drawn(value: string) {
  return (
    valuePicture({
      property: "background",
      value
    }) ?? "none"
  );
}

/** The offset and the color of each stop of a linear or radial gradient. */
function stopsOf(value: string) {
  const markup = drawn(value);
  return [...markup.matchAll(/<stop offset="(?<offset>[^"]*)" stop-color="(?<color>[^"]*)"/gu)].map(({ groups }) => [
    Number(groups?.["offset"]),
    groups?.["color"]
  ]);
}

test("a gradient is blended in the space it names, wherever that is written", () => {
  const plain = stopsOf("linear-gradient(90deg, red, blue)");
  assert.deepEqual(plain, [
    [0, "rgba(255,0,0,1)"],
    [1, "rgba(0,0,255,1)"]
  ]);
  const inOklch = stopsOf("linear-gradient(90deg in oklch longer hue, red, blue)");
  // Halfway the longer way round, red to blue goes through green
  const [, middle] = inOklch.find(([offset]) => offset === 0.5) ?? [];
  assert.match(String(middle), /^rgba\(0,1\d\d,\d+,1\)$/u);
  assert.deepEqual(stopsOf("linear-gradient(in oklch longer hue 90deg, red, blue)"), inOklch);
  for (const [value, line] of [
    ["linear-gradient(90deg in oklch, red, blue)", 'x1="0" y1="20" x2="64" y2="20"'],
    ["linear-gradient(in oklab to right, red, blue)", 'x1="0" y1="20" x2="64" y2="20"'],
    ["linear-gradient(calc(1turn / 4), red, blue)", 'x1="0" y1="20" x2="64" y2="20"'],
    ["linear-gradient(in oklab, red, blue)", 'x1="32" y1="0" x2="32" y2="40"']
  ] as const) {
    assert.ok(drawn(value).includes(line), value);
  }
});

test("a gradient of the newer colors is blended in Oklab, one of the older ones in sRGB", () => {
  assert.equal(stopsOf("linear-gradient(red, hwb(120 0% 0%))").length, 2);
  assert.ok(stopsOf("linear-gradient(oklch(70% .2 30), blue)").length > 2);
  assert.ok(stopsOf("linear-gradient(red, transparent)").length > 2, "premultiplied, so the red does not turn gray");
});

test("stops, hints and radii take any unit and math", () => {
  assert.deepEqual(
    stopsOf("linear-gradient(90deg, red 16px, blue calc(50% + 1rem))").map(([offset]) => offset),
    [0, 0.25, 0.75, 1]
  );
  assert.deepEqual(
    stopsOf("linear-gradient(90deg, red, lime 80%, white, blue)").map(([offset]) => offset),
    [0, 0.8, 0.9, 1]
  );
  const [, , early] = stopsOf("linear-gradient(90deg, red, 20%, blue)");
  assert.ok(Number(early?.[0]) < 0.2 && early?.[1] !== "20%");
  assert.match(drawn("radial-gradient(circle 15px at 10px 10px, red, blue)"), /cx="10" cy="10"/u);
  const once = stopsOf("linear-gradient(90deg, red 0 8px, blue 0 16px)");
  assert.ok(stopsOf("repeating-linear-gradient(90deg, red 0 8px, blue 0 16px)").length > once.length * 2);
});

test("a conic gradient has any color, a turn and hard edges where they are written", () => {
  const markup = drawn("repeating-conic-gradient(from 0.25turn, red 0 7%, rgb(0 0 255) 0 14%)");
  const colors = new Set([...markup.matchAll(/<path d="M32 20[^>]* fill="(?<color>[^"]*)"/gu)].map(match => match[1]));
  assert.deepEqual([...colors], ["rgba(255,0,0,1)", "rgba(0,0,255,1)"]);
});

test("a color that is not known here draws no gradient, never a wrong one", () => {
  for (const value of ["linear-gradient(var(--from), blue)", "conic-gradient(currentcolor, blue)", "none"]) {
    assert.equal(drawn(value), "none", value);
  }
});

test("a gradient a browser rejects has no picture", () => {
  for (const value of ["linear-gradient(to top bottom, red, blue)", "linear-gradient(90deg, 10% red, blue 90%)"]) {
    const picture = valuePicture({
      property: "background-image",
      value
    });
    assert.equal(picture, undefined, value);
  }
});
