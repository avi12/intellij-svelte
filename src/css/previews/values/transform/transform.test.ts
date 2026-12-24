import assert from "node:assert/strict";
import { test } from "node:test";

import { valuePicture } from "#src/css/previews/values/picture.js";

test("a transform reads percentages, units, math and three dimensions, and so do the properties of their own", () => {
  for (const [property, value, matrix] of [
    ["transform", "translate(25%, 10%)", "1 0 0 1 8 2"],
    ["transform", "translate(.5rem)", "1 0 0 1 8 0"],
    ["transform", "scale(120%)", "1.2 0 0 1.2 0 0"],
    ["transform", "rotate(calc(1turn / 4))", "0 1 -1 0 0 0"],
    ["transform", "rotate(atan2(1, 0))", "0 1 -1 0 0 0"],
    ["transform", "rotateY(60deg)", "0.5 0 0 1 0 0"],
    ["transform", "matrix(1, 2, 3, 4, 5, 6)", "1 2 3 4 5 6"],
    ["translate", "25% 10%", "1 0 0 1 8 2"],
    ["rotate", "90deg", "0 1 -1 0 0 0"],
    ["rotate", "x 60deg", "1 0 0 0.5 0 0"],
    ["scale", "1.5 50%", "1.5 0 0 0.5 0 0"]
  ] as const) {
    assert.ok(
      valuePicture({
        property,
        value
      })?.includes(`matrix(${matrix})`),
      `${property}: ${value}`
    );
  }
  assert.equal(
    valuePicture({
      property: "transform",
      value: "rotate(var(--angle))"
    }),
    undefined
  );
});
