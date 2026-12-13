// What a keyword means in a family of properties, for a keyword neither the browser data nor MDN words there. Each
// group names the properties it is true of: a keyword is never described by its name alone, since contain means
// something else in object-fit than in contain-intrinsic-size.
interface RoleGroup {
  properties: RegExp;
  words: Record<string, string>;
}

const BORDER_STYLES = {
  none: "No line is drawn.",
  hidden: "No line is drawn, and in a table it wins over a neighbouring border.",
  dotted: "A series of round dots.",
  dashed: "A series of short dashes.",
  solid: "A single, solid line.",
  double: "Two solid lines with a gap between them.",
  groove: "A carved line that looks pressed into the page.",
  ridge: "A raised line that looks pulled out of the page.",
  inset: "The box looks embedded in the page.",
  outset: "The box looks raised out of the page."
};

export const ROLE_GROUPS: RoleGroup[] = [
  {
    properties: /(?:^|-)(?:border|outline|column-rule|rule)(?:-[a-z-]+)?-style$/u,
    words: BORDER_STYLES
  },
  {
    properties: /(?:^|-)(?:border|outline|column-rule|rule)(?:-[a-z-]+)?-width$|^border(?:-[a-z]+)?$/u,
    words: {
      thin: "A thin line, the browser's smallest step.",
      medium: "A medium line, the browser's middle step.",
      thick: "A thick line, the browser's largest step."
    }
  },
  {
    properties: /(?:background|mask|border-image)-repeat$|^-webkit-mask-repeat/u,
    words: {
      repeat: "The image is tiled to fill the area, repeating along both axes.",
      "repeat-x": "The image is tiled along the horizontal axis only.",
      "repeat-y": "The image is tiled along the vertical axis only.",
      "no-repeat": "The image is drawn once and not tiled.",
      space: "The image is tiled without clipping, with the spare room spread between the tiles.",
      round: "The image is tiled and scaled so a whole number of tiles fills the area."
    }
  },
  {
    properties: /(?:background|mask)-size$|^object-fit$/u,
    words: {
      cover: "Scales the image to cover the whole area, cropping what overflows.",
      contain: "Scales the image as large as it can be while still fitting inside the area."
    }
  },
  {
    properties: /(?:background|mask)-(?:clip|origin)$|^-webkit-(?:background|mask)-(?:clip|origin)$|^box-sizing$/u,
    words: {
      "padding-box": "The area out to the outer edge of the padding.",
      "border-box": "The area out to the outer edge of the border.",
      "content-box": "The area of the content only, inside the padding."
    }
  },
  {
    properties: /^corner(?:-[a-z-]+)?-shape$|^corner-shape$/u,
    words: {
      round: "Rounded: the corner is a circular arc.",
      scoop: "Scooped: the corner is cut inward with a concave arc.",
      bevel: "Bevelled: the corner is cut off by a straight diagonal line.",
      notch: "Notched: the corner is cut inward with a square step.",
      square: "Square: the corner stays a right angle.",
      squircle: "Squircle: a smooth curve between a rounded and a square corner."
    }
  },
  {
    properties: /^grid-template(?:-columns|-rows)?$|^grid-auto-(?:columns|rows)$/u,
    words: {
      minmax: "A size range: at least the first value, at most the second.",
      "fit-content": "Fits the content, but never past the available space.",
      "auto-fill": "Fills the row with as many tracks as fit, keeping empty ones.",
      "auto-fit": "Fills the row with as many tracks as fit, then collapses the empty ones.",
      "min-content": "The smallest size the content fits in without overflowing.",
      "max-content": "The size of the content laid out without wrapping."
    }
  },
  {
    properties: /^(?:-ms-)?grid-(?:columns|rows)$/u,
    words: {
      "min-content": "The smallest size the content fits in without overflowing.",
      "max-content": "The size of the content laid out without wrapping."
    }
  },
  {
    properties: /^scroll-snap-type$/u,
    words: {
      mandatory: "The scroll container must always rest on a snap position.",
      proximity: "The scroll container may rest on a snap position when it ends near one."
    }
  },
  {
    properties: /^border-collapse$/u,
    words: {
      collapse: "Neighbouring borders merge into one.",
      separate: "Each cell keeps its own border."
    }
  },
  {
    properties: /^font-display$/u,
    words: {
      swap: "Shows text in a fallback font at once and swaps in the web font when it loads.",
      fallback: "Shows a fallback font for a short time and swaps in the web font only if it loads quickly.",
      optional: "Uses the web font only if it is already available, and never swaps it in later."
    }
  },
  {
    properties: /(?:^|-)font-feature-settings$/u,
    words: {
      on: "Turns the feature on.",
      off: "Turns the feature off."
    }
  },
  {
    properties: /user-modify$/u,
    words: {
      "read-only": "The user cannot edit the content.",
      "read-write": "The user can edit the content.",
      "write-only": "The user can enter content but not read it."
    }
  },
  {
    properties: /^-webkit-overflow-scrolling$/u,
    words: {
      touch: "Scrolls with momentum on a touch screen."
    }
  },
  {
    properties: /^counter-reset$/u,
    words: {
      reversed: "Counts the elements down instead of up."
    }
  },
  {
    properties: /^clip$/u,
    words: {
      rect: "A rectangle, rect(top, right, bottom, left)."
    }
  },
  {
    properties: /^d$/u,
    words: {
      path: 'A shape drawn by an SVG path string, path("...").'
    }
  },
  {
    properties: /^alignment-baseline$/u,
    words: {
      "text-before-edge": "Aligns to the top of the text.",
      "text-after-edge": "Aligns to the bottom of the text."
    }
  },
  {
    properties: /^animation-trigger$/u,
    words: {
      play: "Plays the animation when the trigger fires.",
      pause: "Pauses the animation when the trigger fires.",
      reset: "Resets the animation when the trigger fires.",
      replay: "Plays the animation again from the start when the trigger fires."
    }
  }
];

/** The description a group gives [keyword] of [property]; undefined when no group names both. */
export function roleOf({ property, keyword }: { property: string; keyword: string }) {
  return ROLE_GROUPS.find(group => group.properties.test(property) && keyword in group.words)?.words[keyword];
}
