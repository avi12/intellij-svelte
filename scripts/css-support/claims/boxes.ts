import type { Claims } from "#scripts/css-support/claim.ts";
import { never, works } from "#scripts/css-support/claim.ts";

const PNG = 'url("data:image/png;base64,AAAA")';
const SVG = 'url("data:image/svg+xml;base64,PHN2Zy8+")';
const HALVES = "linear-gradient(red, blue)";
const FILTERS = [
  "blur(2px)",
  "brightness(1.2)",
  "contrast(80%)",
  "drop-shadow(1px 2px 3px red)",
  "grayscale(1)",
  "hue-rotate(90deg)",
  "invert()",
  "opacity(50%)",
  "saturate(2)",
  "sepia(1)"
];
const TRANSFORM_STEPS = [
  "matrix(1, 0, 0, 1, 4, 0)",
  "rotate(4deg)",
  "scale(1.2, 50%)",
  "scaleX(2)",
  "scaleY(2)",
  "skew(4deg, 2deg)",
  "skewX(4deg)",
  "skewY(4deg)",
  "translate(4px, 50%)",
  "translateX(4px)",
  "translateY(calc(50% - 4px))",
  "matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)",
  "perspective(400px)",
  "rotate3d(1, 1, 0, 45deg)",
  "rotateX(45deg)",
  "rotateY(45deg)",
  "rotateZ(45deg)",
  "scale3d(1, 1, 2)",
  "scaleZ(2)",
  "translate3d(1px, 2px, 3px)",
  "translateZ(3px)"
];
const CORNER_SHAPES = ["bevel", "notch", "round", "scoop", "square", "squircle", "superellipse(1.5)"];
const PATH = 'path("M 0 0 h 10 v 10 z")';
const BASIC_SHAPES = [
  "circle(40% at left 10px)",
  "ellipse(closest-side 20px)",
  "inset(1px 2px round 4px)",
  PATH,
  "polygon(0 0, 100% 0, 50% 100%)",
  "rect(0 100% 50% auto round 4px)",
  "shape(from 0 0, line to 100% 0, curve to 0 100% with 50% 50%, close)",
  "xywh(0 0 50% 20px)"
];

function panel(declarations: string) {
  return works(`panel { ${declarations} }`);
}

/** A claim for each value under `<key>.<the name of its function>`, that it works in `property`. */
function each({ key, property, values }: { key: string; property: string; values: readonly string[] }) {
  return Object.fromEntries(
    values.map(value => [`${key}.${value.split("(", 1).join("")}`, panel(`${property}: ${value}`)])
  );
}

const CORNERS = ["top-left", "top-right", "bottom-right", "bottom-left"];
const EVERY_GRADIENT = ["linear", "radial", "conic"].flatMap(kind => [
  `${kind}-gradient`,
  `repeating-${kind}-gradient`
]);
const STRAIGHT_GRADIENTS = EVERY_GRADIENT.filter(name => !name.includes("conic"));
const LINEAR_GRADIENTS = EVERY_GRADIENT.filter(name => name.includes("linear"));
const RADIAL_GRADIENTS = EVERY_GRADIENT.filter(name => name.includes("radial"));

/** What a gradient can say, by the feature it is, and the gradients that have it. */
const GRADIENT_FORMS: readonly (readonly [string, string, readonly string[]])[] = [
  ["", "red, blue 80%", EVERY_GRADIENT],
  [".doubleposition", "red 0 25%, blue 50% 100%", [...STRAIGHT_GRADIENTS, "conic-gradient"]],
  [".single_color_stop", "red", EVERY_GRADIENT],
  [".interpolation_color_space", "in oklch, red, blue", EVERY_GRADIENT],
  [".hue_interpolation_method", "in hsl longer hue, red, blue", EVERY_GRADIENT],
  [".interpolation_hints", "red, 20%, blue", STRAIGHT_GRADIENTS],
  [".premultiplied_gradients", "red, transparent", ["linear-gradient", "radial-gradient"]],
  [".to", "to top right, red, blue", LINEAR_GRADIENTS],
  [".unitless_0_angle", "0, red, blue", LINEAR_GRADIENTS],
  [".at", "at 10px 20%, red, blue", RADIAL_GRADIENTS]
];

function gradientClaims() {
  return Object.fromEntries(
    GRADIENT_FORMS.flatMap(([form, inner, names]) =>
      names.map(name => [`css.types.gradient.${name}${form}`, panel(`background-image: ${name}(${inner})`)])
    )
  );
}

function cornerClaims() {
  return Object.fromEntries(
    CORNERS.flatMap(corner => [
      [`css.properties.border-${corner}-radius.elliptical_corners`, panel(`border-${corner}-radius: 10px 20px`)],
      [`css.properties.border-${corner}-radius.percentages`, panel(`border-${corner}-radius: 50%`)]
    ])
  );
}

const NO_REQUEST = never({
  reason:
    "a stylesheet's pictures are the plugin's own files, read as the plugin is built, so no request is made that this could change",
  css: 'panel { background-image: url("a.png" crossorigin(anonymous)) }'
});
const NO_DOCUMENT =
  "there is no document whose SVG elements url(#...) could name: use the shapes of clip-path, a picture as mask-image, or the filter functions";

/** The features of `boxes` whose key alone does not say how to try them. */
export const BOXES_CLAIMS: Claims = {
  "css.types.blend-mode": panel("mix-blend-mode: multiply; background-blend-mode: screen"),
  "css.properties.mix-blend-mode.svg_elements": works("svg-image { mix-blend-mode: multiply }"),
  "css.properties.background.multiple_backgrounds": panel(`background: ${PNG} left, ${HALVES}, red`),
  "css.properties.background.background-clip": panel(`background: ${HALVES} padding-box`),
  "css.properties.background.background-origin": panel(`background: ${HALVES} content-box border-box`),
  "css.properties.background.background-size": panel(`background: ${HALVES} 0 0 / 10px auto`),
  "css.properties.background.SVG_image_as_background": panel(`background: ${SVG}`),
  "css.properties.background-attachment.multiple_backgrounds": panel("background-attachment: fixed, local"),
  "css.properties.background-image.multiple_backgrounds": panel(`background-image: ${PNG}, ${HALVES}`),
  "css.properties.background-image.gradients": panel(`background-image: ${HALVES}`),
  "css.properties.background-image.image-set": panel(`background-image: image-set(${PNG} 1x, ${PNG} 2x)`),
  "css.properties.background-image.svg_images": panel(`background-image: ${SVG}`),
  "css.properties.background-position.multiple_backgrounds": panel("background-position: 0 0, center"),
  "css.properties.background-position.side-relative_values": panel("background-position: right 10px bottom 5%"),
  "css.properties.background-position-x.side-relative_values": panel("background-position-x: right 10px"),
  "css.properties.background-position-y.side-relative_values": panel("background-position-y: bottom 5%"),
  "css.properties.background-repeat.2-value": panel("background-repeat: repeat space"),
  "css.properties.background-repeat.multiple_backgrounds": panel("background-repeat: no-repeat, round"),
  "css.properties.border-image.fill": panel(`border-image: ${HALVES} 10 fill`),
  "css.properties.border-image.gradient": panel(`border-image: ${HALVES} 1`),
  "css.properties.border-image.optional_border_image_slice": panel(`border-image: ${HALVES}`),
  ...cornerClaims(),
  "css.properties.border-radius.4_values_for_4_corners": panel("border-radius: 1px 2px 3px 4px"),
  "css.properties.border-radius.elliptical_borders": panel("border-radius: 10px 20px / 30px"),
  "css.properties.border-radius.percentages": panel("border-radius: 50%"),
  "css.types.line-style": panel("border-style: double"),
  "css.types.line-width": panel("border-width: thick"),
  "css.properties.box-shadow.inset": panel("box-shadow: inset 1px 1px red"),
  "css.properties.box-shadow.multiple_shadows": panel("box-shadow: 1px 1px red, 2px 2px 4px blue"),
  "css.properties.box-shadow.spread_radius": panel("box-shadow: 1px 1px 2px 3px red"),
  "css.types.shape": panel("position: absolute; clip: rect(1px, 20px, 10px, 0)"),
  "css.types.shape.rect": panel("position: absolute; clip: rect(1px, auto, 10px, 0)"),
  "css.properties.clip-path.basic_shape": panel("clip-path: circle(40%)"),
  "css.properties.clip-path.html_elements": works("button { clip-path: inset(2px) }"),
  "css.properties.clip-path.is_animatable": panel("clip-path: circle(40%); transition: clip-path 1s"),
  "css.properties.clip-path.path": panel(`clip-path: ${PATH}`),
  "css.properties.clip-path.svg_elements": works("svg-image { clip-path: circle(40%) }"),
  "css.types.gradient": panel(`background-image: ${HALVES}`),
  ...gradientClaims(),
  "css.types.corner-shape-value": panel("corner-shape: squircle"),
  "css.types.superellipse": panel("corner-shape: superellipse(-infinity)"),
  ...each({
    key: "css.types.corner-shape-value",
    property: "corner-shape",
    values: CORNER_SHAPES
  }),
  "css.types.image": panel(`background-image: ${PNG}`),
  "css.types.image.cross-fade": panel(`background-image: cross-fade(${PNG} 30%, ${HALVES})`),
  "css.types.image.filter": panel(`background-image: filter(${PNG}, blur(2px))`),
  "css.types.image.image-set": panel(`background-image: image-set(${PNG} 1x, ${PNG} 2x type("image/png"))`),
  "css.types.image.paint": never({
    reason:
      "a paint worklet is a script a browser runs: draw it in a <canvas>, or write it as a gradient or an SVG file",
    css: "panel { background-image: paint(checkers) }"
  }),
  ...each({
    key: "css.properties.filter",
    property: "filter",
    values: FILTERS
  }),
  ...each({
    key: "css.types.filter-function",
    property: "backdrop-filter",
    values: FILTERS
  }),
  "css.types.filter-function": panel("filter: blur(1px) sepia()"),
  "css.properties.filter.svg_elements": works("svg-image { filter: grayscale(1) }"),
  "css.types.url": panel(`background-image: ${PNG}`),
  "css.types.url.cross-origin": NO_REQUEST,
  "css.types.url.integrity": NO_REQUEST,
  "css.types.url.referrer-policy": NO_REQUEST,
  "css.properties.rotate.x_y_z_angle": panel("rotate: 1 1 0 45deg"),
  "css.properties.mask-image.multiple_mask_images": panel(`mask-image: ${PNG}, ${HALVES}`),
  "css.properties.mask-image.svg_masks": never({
    reason: NO_DOCUMENT,
    css: "panel { mask-image: url(#mask) }"
  }),
  "css.properties.opacity.percentages": panel("opacity: 40%"),
  "css.types.basic-shape": panel("clip-path: circle()"),
  "css.types.basic-shape.animation": works(
    "@keyframes grow { to { clip-path: circle(80%) } } panel { clip-path: circle(1%); animation: grow 1s }"
  ),
  ...each({
    key: "css.types.basic-shape",
    property: "clip-path",
    values: BASIC_SHAPES
  }),
  "css.types.basic-shape.path.clip-path": panel('clip-path: path(evenodd, "M 0 0 h 10 v 10 z")'),
  "css.types.basic-shape.polygon.round": panel("clip-path: polygon(round 4px, 0 0, 100% 0, 50% 100%)"),
  "css.types.basic-shape.path.offset-path": panel(`offset-path: ${PATH}`),
  "css.types.basic-shape.path.d": never({
    reason: "a picture's shapes are not elements a stylesheet reaches: write the path inside the SVG",
    css: 'svg-image { d: path("M 0 0 h 10") }'
  }),
  "css.properties.transform-origin.svg_elements": works("svg-image { transform-origin: top left; rotate: 4deg }"),
  "css.properties.transform-origin.three_value_syntax": panel("transform-origin: left top 10px"),
  "css.types.position": panel("background-position: center"),
  "css.types.position.four_value_syntax": panel("background-position: right 1px top 2px"),
  "css.types.position.keyword_value_syntax": panel("perspective-origin: left bottom"),
  "css.types.transform-function": panel("transform: rotate(4deg) scale(2)"),
  "css.properties.transform.3d": panel("transform: perspective(400px) rotateY(45deg)"),
  ...each({
    key: "css.types.transform-function",
    property: "transform",
    values: TRANSFORM_STEPS
  }),
  "css.types.transform-function.perspective.none": panel("transform: perspective(none)")
};
