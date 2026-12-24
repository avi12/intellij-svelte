import assert from "node:assert/strict";
import { test } from "node:test";

import { valuePicture } from "#src/css/previews/values/picture.js";

/** The markup of a value's picture, or "none". */
function drawn(declaration: { property: string; value: string }) {
  return valuePicture(declaration) ?? "none";
}

test("every basic shape is drawn where it is", () => {
  for (const [value, shape] of [
    ["xywh(4px 4px 20px 10px)", 'd="M20 14H40V24'],
    ["rect(4px 24px 14px auto)", 'd="M16 14H40V24'],
    ["inset(0 round 4px)", 'd="M20 10H44a4 4 0 0 1 4 4V26'],
    ["path('M0 0 L32 0 L16 20 Z')", 'transform="translate(16 10)" d="M0 0 L32 0 L16 20 Z"'],
    ["shape(from 0 0, line to 100% 0, vline by 10px, close)", 'd="M16 10L48 10L48 20Z"'],
    ["shape(from 0 0, curve by 10px 0 with 5px 5px/5px -5px, arc to 0 0 of 5px)", "C21 15 21 5 26 10A5 5 0 0 0 16 10"],
    ["circle(farthest-side)", 'rx="16" ry="16"'],
    ["circle(calc(4px + 4px))", 'rx="8" ry="8"'],
    ["ellipse(25% 50% at right top)", 'cx="48" cy="10" rx="8" ry="10"']
  ] as const) {
    assert.ok(
      drawn({
        property: "clip-path",
        value
      }).includes(shape),
      value
    );
  }
  assert.match(
    drawn({
      property: "offset-path",
      value: "circle(40%)"
    }),
    /<g fill="none" stroke="#4a90d9"/u
  );
  assert.match(
    drawn({
      property: "corner-shape",
      value: "bevel superellipse(1.5)"
    }),
    /<path d="M/u
  );
});
