/** How a picture fits its component and how an SVG is painted: the keys of the `style` attribute's object that carry it. */
export const PICTURES_KEYS = {
  OBJECT_FIT: "objectFit",
  OBJECT_POSITION: "objectPosition",
  OBJECT_VIEW_BOX: "objectViewBox",
  IMAGE_RENDERING: "imageRendering",
  IMAGE_ORIENTATION: "imageOrientation",
  FILL: "fill",
  FILL_OPACITY: "fillOpacity",
  FILL_RULE: "fillRule",
  STROKE: "stroke",
  STROKE_OPACITY: "strokeOpacity",
  STROKE_WIDTH: "strokeWidth",
  STROKE_LINECAP: "strokeLinecap",
  STROKE_LINEJOIN: "strokeLinejoin",
  STROKE_MITERLIMIT: "strokeMiterlimit",
  STROKE_DASHARRAY: "strokeDasharray",
  STROKE_DASHOFFSET: "strokeDashoffset",
  PAINT_ORDER: "paintOrder"
} as const;
