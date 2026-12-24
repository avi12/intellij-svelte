import type { Drawing } from "#src/css/previews/drawings/svg.js";
import { CORNER_CURVATURES, corneredBox } from "#src/css/previews/numbers/superellipse.js";

const BOX = {
  left: 2,
  top: 2,
  width: 12,
  height: 12,
  radius: 5
};

/** The values of `corner-shape` and of the properties of its corners: a box whose corners have the shape. */
export const CORNER_SHAPES: ReadonlyMap<string, Drawing> = new Map(
  [...CORNER_CURVATURES].map(
    ([keyword, curvature]) =>
      [
        keyword,
        `<path d="${corneredBox({
          ...BOX,
          curvatures: [curvature, curvature, curvature, curvature]
        })}"/>`
      ] as const
  )
);
