import assert from "node:assert/strict";
import { test } from "node:test";

import { LINE_MARKERS_SCHEMAS, LineMarkersMessageType } from "#src/protocol/areas/editor/markers/line-markers.js";

import { toGutterMark } from "./gutter-icon.ts";
import { lineMarkerInputSchema } from "./line-marker.ts";

const SPLIT_SWATCH =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect x="2" y="2" width="6" height="12" fill="#ffffff" fill-opacity="0.50"/><rect x="8" y="2" width="6" height="12" fill="#101010"/></svg>';

test("a marker with a split light and dark swatch reaches the host as one svg icon with its offset and tooltip", () => {
  const input = lineMarkerInputSchema.parse({
    offset: 7,
    icon: {
      svg: SPLIT_SWATCH
    },
    tooltip: "brand-colour: light / dark"
  });
  const mark = {
    ...toGutterMark({
      icon: input,
      keep: () => "1"
    }),
    offset: input.offset
  };
  const [wire] = LINE_MARKERS_SCHEMAS[LineMarkersMessageType.LINE_MARKERS].returns.parse([mark]);
  assert.deepEqual(wire?.icon, { svg: SPLIT_SWATCH });
  assert.equal(wire?.offset, 7);
  assert.equal(wire?.tooltip, "brand-colour: light / dark");
});
