import { FRAME, rects } from "#src/css/previews/drawings/shapes.js";
import type { Drawing } from "#src/css/previews/drawings/svg.js";

const ITEM = {
  width: 2.8,
  height: 3.6
};
const LEFT = 3;
const STEP = 3.7;
const FIRST_LINE = 3.6;
const SECOND_LINE = 8.8;
const ONE_LINE = 6.2;

// Lines of items, each as many as it says
function lines(
  counts: readonly {
    top: number;
    count: number;
  }[]
) {
  const items = counts.flatMap(({ top, count }) =>
    Array.from({ length: count }, (_unused, index) => ({
      ...ITEM,
      x: LEFT + index * STEP,
      y: top
    }))
  );
  return rects(items);
}

/** The values of `flex-wrap`: items that run past their box, or go on in the next line, below or above. */
export const FLEX_WRAPS = new Map<string, Drawing>([
  [
    "nowrap",
    `${FRAME}${lines([
      {
        top: ONE_LINE,
        count: 4
      }
    ])}`
  ],
  [
    "wrap",
    `${FRAME}${lines([
      {
        top: FIRST_LINE,
        count: 3
      },
      {
        top: SECOND_LINE,
        count: 1
      }
    ])}`
  ],
  [
    "wrap-reverse",
    `${FRAME}${lines([
      {
        top: FIRST_LINE,
        count: 1
      },
      {
        top: SECOND_LINE,
        count: 3
      }
    ])}`
  ],
  [
    "balance",
    `${FRAME}${lines([
      {
        top: FIRST_LINE,
        count: 2
      },
      {
        top: SECOND_LINE,
        count: 2
      }
    ])}`
  ]
]);
