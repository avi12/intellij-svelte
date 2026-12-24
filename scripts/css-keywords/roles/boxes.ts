// The lines, boxes, corners and painted layers of an element.
import type { RoleGroup } from "./group.ts";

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

/** The box an area is measured to; `subject` says what lies there. */
function boxWords(subject: string) {
  return {
    "content-box": `${subject} the content box, inside the padding.`,
    "padding-box": `${subject} the padding box, inside the border.`,
    "border-box": `${subject} the border box, out to the outer edge of the border.`,
    "margin-box": `${subject} the margin box, out to the outer edge of the margin.`,
    "fill-box": `${subject} the box around the shape of an SVG element, without its stroke.`,
    "stroke-box": `${subject} the box around the shape and the stroke of an SVG element.`,
    "view-box": `${subject} the view box of the nearest svg element.`
  };
}

export const BOX_ROLES: readonly RoleGroup[] = [
  {
    properties: /^(?:column-|row-)?rule-inset(?:-start|-end)?$/u,
    words: {
      "overlap-join": "Lines that meet where gaps cross join neatly, each reaching the far side of the other."
    }
  },
  {
    properties: /^-webkit-mask$/u,
    words: {
      content: "Old WebKit's name of content-box: the mask ends at the content, inside the padding."
    }
  },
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
    properties: /^border-collapse$/u,
    words: {
      collapse: "Neighbouring borders merge into one.",
      separate: "Each cell keeps its own border."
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
    properties: /^(?:column-|row-)?rule$/u,
    words: {
      none: "No line is drawn between the columns or rows."
    }
  },
  {
    properties: /^outline(?:-color)?$/u,
    words: {
      auto: "The browser draws the outline as it draws its own focus ring."
    }
  },
  {
    properties: /^background$/u,
    words: boxWords("Starts and cuts off the background at")
  },
  {
    properties: /^(?:-webkit-)?mask$/u,
    words: boxWords("Starts and cuts off the mask at")
  },
  {
    properties: /^(?:-webkit-)?mask$/u,
    words: {
      none: "There is no mask image, so the whole element shows.",
      auto: "The mask image keeps its own size, or fills the size left open by the other axis.",
      alpha: "What is transparent in the mask image hides the element there.",
      luminance: "What is dark in the mask image hides the element there.",
      repeat: "The mask image is tiled to fill the area, repeating along both axes.",
      space: "The mask image is tiled without clipping, with the spare room spread between the tiles.",
      round: "The mask image is tiled and scaled so a whole number of tiles fills the area."
    }
  },
  {
    properties: /^border-shape$/u,
    words: boxWords("Fits the shape of the border to")
  },
  {
    properties: /^(?:border-shape|clip-path|offset|offset-path|shape-outside)$/u,
    words: {
      shape: "A shape drawn by commands in CSS units, shape(from ...)."
    }
  },
  {
    properties: /^offset(?:-path)?$/u,
    words: boxWords("The path runs along the edge of")
  },
  {
    properties: /^overflow-clip-(?:box|margin)$/u,
    words: boxWords("Overflowing content is cut off at")
  },
  {
    properties: /^stroke$/u,
    words: {
      "context-fill": "Takes the fill of the element that uses the marker or glyph this shape is in."
    }
  },
  {
    properties: /^stroke-linejoin$/u,
    words: {
      "miter-clip": "A sharp corner whose tip is cut off straight where it passes the miter limit."
    }
  },
  {
    properties: /^paint-order$/u,
    words: {
      fill: "Paints the fill at this place in the order.",
      stroke: "Paints the stroke at this place in the order.",
      markers: "Paints the markers at this place in the order."
    }
  },
  {
    properties: /^vector-effect$/u,
    words: {
      "non-scaling-size": "The shape keeps its size when the drawing is scaled.",
      "non-rotation": "The shape stays upright when the drawing is turned.",
      "fixed-position": "The shape stays in place when the drawing is moved."
    }
  },
  {
    properties: /^empty-cells$/u,
    words: {
      "-moz-show-background": "Old Firefox: an empty cell shows its background but no border."
    }
  },
  {
    properties: /^image-rendering$/u,
    words: {
      "-moz-crisp-edges": "Old Firefox's name for crisp-edges: scaling keeps the edges of the image sharp."
    }
  },
  {
    properties: /^path-length$/u,
    words: {
      none: "The path is as long as it is drawn, with no length of its own set."
    }
  }
];
