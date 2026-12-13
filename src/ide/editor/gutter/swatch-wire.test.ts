import assert from "node:assert/strict";
import { test } from "node:test";

import { LINE_MARKERS_SCHEMAS, LineMarkersMessageType } from "#src/protocol/areas/editor/markers/line-markers.js";

import { toGutterMark } from "./gutter-icon.ts";
import { lineMarkerInputSchema, markerIcon, ONE_ICON_MESSAGE } from "./line-marker.ts";

/** A parsed marker as the markers feature hands it to the host. */
function wireOf({ offset, icon, colors, target: _target, ...rest }: ReturnType<typeof lineMarkerInputSchema.parse>) {
  return {
    ...toGutterMark({
      icon: {
        ...rest,
        icon: markerIcon({
          icon,
          colors
        })
      },
      keep: () => "1"
    }),
    offset
  };
}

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
  const mark = wireOf(input);
  const [wire] = LINE_MARKERS_SCHEMAS[LineMarkersMessageType.LINE_MARKERS].returns.parse([mark]);
  assert.deepEqual(wire?.icon, { svg: SPLIT_SWATCH });
  assert.equal(wire?.offset, 7);
  assert.equal(wire?.tooltip, "brand-colour: light / dark");
});

test("a marker with colors reaches the host as a swatch the host paints, first color on the left", () => {
  const input = lineMarkerInputSchema.parse({
    offset: 3,
    colors: ["#ffffff", "#1c1c1cff"],
    tooltip: "light / dark"
  });
  const [wire] = LINE_MARKERS_SCHEMAS[LineMarkersMessageType.LINE_MARKERS].returns.parse([wireOf(input)]);
  assert.deepEqual(wire?.icon, { colors: ["#ffffff", "#1c1c1cff"] });
});

test("a marker with neither icon nor colors draws the default marker icon", () => {
  const input = lineMarkerInputSchema.parse({ offset: 0 });
  assert.equal(wireOf(input).icon, "AllIcons.Gutter.ImplementedMethod");
});

test("a marker refuses both an icon and colors, and colors that are not #rrggbb or #rrggbbaa, saying the fix", () => {
  const both = lineMarkerInputSchema.safeParse({
    offset: 0,
    icon: {
      svg: SPLIT_SWATCH
    },
    colors: ["#ffffff"]
  });
  assert.equal(both.error?.issues[0]?.message, ONE_ICON_MESSAGE);
  for (const colors of [[], ["red"], ["#fff"]]) {
    const parsed = lineMarkerInputSchema.safeParse({
      offset: 0,
      colors
    });
    assert.equal(parsed.success, false, JSON.stringify(colors));
    assert.match(parsed.error?.issues[0]?.message ?? "", /swatch/u);
  }
});
