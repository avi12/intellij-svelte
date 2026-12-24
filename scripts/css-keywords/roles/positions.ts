// Places: where an image, an origin or a snap point lies in its box, and where a positioned element lies by its anchor.
import type { RoleGroup } from "./group.ts";

/** Where a position is in a box; BOX stands for the box. */
const PLACES: Readonly<Record<string, string>> = {
  left: "the left edge of BOX",
  center: "the center of BOX",
  right: "the right edge of BOX",
  top: "the top edge of BOX",
  bottom: "the bottom edge of BOX",
  "x-start": "the edge where the horizontal axis of BOX starts",
  "x-end": "the edge where the horizontal axis of BOX ends",
  "y-start": "the edge where the vertical axis of BOX starts",
  "y-end": "the edge where the vertical axis of BOX ends"
};

/** The words of a position: what the property places, and the box it is placed in. */
function placeWords({ subject, box }: { subject: string; box: string }) {
  return Object.fromEntries(
    Object.entries(PLACES).map(([word, place]) => [word, `${subject} ${place.replace("BOX", box)}.`])
  );
}

/** The sides that follow a writing direction, by the direction they follow and by the axis they are on. */
const DIRECTIONS = {
  "": "the writing direction of the containing block",
  "self-": "the writing direction of the element itself"
};
const AXES = {
  "": "",
  "x-": " along the horizontal axis",
  "y-": " along the vertical axis",
  "block-": " in the block direction",
  "inline-": " in the inline direction"
};
const ENDS = {
  start: "before",
  end: "after"
};

/** A side of the anchor by the names it has, and where it is. */
interface Side {
  names: string[];
  where: (anchor: string) => string;
}

const LOGICAL_SIDES: Side[] = Object.entries(DIRECTIONS).flatMap(([own, direction]) =>
  Object.entries(AXES).flatMap(([axis, along]) =>
    Object.entries(ENDS).map(([end, preposition]) => ({
      // The second name is the older spelling, x-self-start for self-x-start
      names: [`${own}${axis}${end}`, `${axis}${own}${end}`],
      where: (anchor: string) => `${preposition} ${anchor}${along}, by ${direction}`
    }))
  )
);
const SIDES: Side[] = [
  {
    names: ["left"],
    where: anchor => `to the left of ${anchor}`
  },
  {
    names: ["right"],
    where: anchor => `to the right of ${anchor}`
  },
  {
    names: ["top"],
    where: anchor => `above ${anchor}`
  },
  {
    names: ["bottom"],
    where: anchor => `below ${anchor}`
  },
  ...LOGICAL_SIDES
];

const AREAS = {
  center: "In line with the anchor.",
  "span-all": "The whole axis: before the anchor, in line with it and after it.",
  ...Object.fromEntries(
    SIDES.flatMap(({ names, where }) =>
      names.flatMap(name => [
        [name, `The area ${where("the anchor")}.`],
        [`span-${name}`, `In line with the anchor, and the area ${where("it")}.`]
      ])
    )
  )
};

export const POSITION_ROLES: readonly RoleGroup[] = [
  {
    properties: /^background(?:-position(?:-[xy])?)?$/u,
    words: placeWords({
      subject: "Lines the background image up with",
      box: "its area"
    })
  },
  {
    properties: /^(?:-webkit-)?mask(?:-position)?$/u,
    words: placeWords({
      subject: "Lines the mask image up with",
      box: "its area"
    })
  },
  {
    properties: /^object-position$/u,
    words: placeWords({
      subject: "Lines the image or video up with",
      box: "the element"
    })
  },
  {
    properties: /^offset-anchor$/u,
    words: placeWords({
      subject: "The element follows the path with",
      box: "its box"
    })
  },
  {
    properties: /^offset(?:-position)?$/u,
    words: {
      ...placeWords({
        subject: "The path starts at",
        box: "the containing block"
      }),
      auto: "The path starts at the top left of the element's own place."
    }
  },
  {
    properties: /^transform-origin$/u,
    words: placeWords({
      subject: "The element turns and grows about",
      box: "its box"
    })
  },
  {
    properties: /^perspective-origin$/u,
    words: placeWords({
      subject: "The viewer looks from",
      box: "the element"
    })
  },
  {
    properties: /^scroll-snap-coordinate$/u,
    words: placeWords({
      subject: "Obsolete: the element snaps by",
      box: "its box"
    })
  },
  {
    properties: /^scroll-snap-destination$/u,
    words: placeWords({
      subject: "Obsolete: elements snap to",
      box: "the scroll container"
    })
  },
  {
    properties: /^position-(?:area|try|try-fallbacks)$/u,
    words: AREAS
  },
  {
    properties: /^position-try(?:-fallbacks)?$/u,
    words: {
      none: "There is no other position to try when the element does not fit.",
      "flip-x": "Tries the position mirrored from left to right, margins included.",
      "flip-y": "Tries the position mirrored from top to bottom, margins included."
    }
  },
  {
    properties: /^position-visibility$/u,
    words: {
      "anchors-valid": "The older name of anchor-valid: the element shows only while its anchor exists.",
      "anchors-visible": "The older name of anchor-visible: the element shows only while its anchor is in view."
    }
  },
  {
    properties: /^anchor-name$/u,
    words: {
      none: "The element is no anchor."
    }
  }
];
