// Every key of the `style` attribute's object, mirrored by `ui/style/StyleKey.kt`.

/** The keys of the `style` attribute's object; `null` takes a key back out. */
export const WireKey = {
  DISPLAY: "display",
  FLEX_DIRECTION: "flexDirection",
  FLEX_GROW: "flexGrow",
  ROW_GAP: "rowGap",
  COLUMN_GAP: "columnGap",
  GRID_COLUMNS: "gridColumns",
  ALIGN_ITEMS: "alignItems",
  ALIGN_SELF: "alignSelf",
  JUSTIFY_CONTENT: "justifyContent",
  PADDING_TOP: "paddingTop",
  PADDING_RIGHT: "paddingRight",
  PADDING_BOTTOM: "paddingBottom",
  PADDING_LEFT: "paddingLeft",
  MARGIN_TOP: "marginTop",
  MARGIN_RIGHT: "marginRight",
  MARGIN_BOTTOM: "marginBottom",
  MARGIN_LEFT: "marginLeft",
  WIDTH: "width",
  WIDTH_PERCENT: "widthPercent",
  HEIGHT: "height",
  MIN_WIDTH: "minWidth",
  MIN_WIDTH_PERCENT: "minWidthPercent",
  MIN_HEIGHT: "minHeight",
  MAX_WIDTH: "maxWidth",
  MAX_WIDTH_PERCENT: "maxWidthPercent",
  MAX_HEIGHT: "maxHeight",
  COLOR: "color",
  BACKGROUND_COLOR: "backgroundColor",
  FONT_WEIGHT: "fontWeight",
  FONT_SIZE: "fontSize",
  FONT_STYLE: "fontStyle",
  FONT_FAMILY: "fontFamily",
  BORDER_WIDTH: "borderWidth",
  BORDER_COLOR: "borderColor",
  BORDER_RADIUS: "borderRadius",
  ACCENT_COLOR: "accentColor",
  CARET_COLOR: "caretColor",
  SCROLLBAR_THUMB: "scrollbarThumb",
  SCROLLBAR_TRACK: "scrollbarTrack",
  SCROLLBAR_WIDTH: "scrollbarWidth",
  TEXT_DECORATION: "textDecoration",
  CURSOR: "cursor",
  TRANSITIONS: "transitions",
  ANIMATION_DURATION: "animationDuration",
  ANIMATION_DELAY: "animationDelay",
  ANIMATION_EASING: "animationEasing",
  ANIMATION_ITERATIONS: "animationIterations",
  ANIMATION_DIRECTION: "animationDirection",
  ANIMATION_FILL: "animationFill",
  KEYFRAMES: "keyframes",
  PARTS: "parts"
} as const;

/**
 * The keys the engine reads itself and never sends to the host: what a container is, the ratio that sizes a box and
 * the name of the animation whose steps it looks up. The cascade takes them out of the resolved object.
 */
export const EngineKey = {
  CONTAINER_TYPE: "containerType",
  CONTAINER_NAME: "containerName",
  ASPECT_RATIO: "aspectRatio",
  ANIMATION_NAME: "animationName"
} as const;
