//! The keys of the `style` attribute's object, and the ones the engine keeps to itself.

/// The keys of the `style` attribute's object; `null` takes a key back out.
pub mod wire {
    /// `display`.
    pub const DISPLAY: &str = "display";
    /// `flexDirection`.
    pub const FLEX_DIRECTION: &str = "flexDirection";
    /// `flexGrow`.
    pub const FLEX_GROW: &str = "flexGrow";
    /// `rowGap`.
    pub const ROW_GAP: &str = "rowGap";
    /// `columnGap`.
    pub const COLUMN_GAP: &str = "columnGap";
    /// `gridColumns`.
    pub const GRID_COLUMNS: &str = "gridColumns";
    /// `alignItems`.
    pub const ALIGN_ITEMS: &str = "alignItems";
    /// `alignSelf`.
    pub const ALIGN_SELF: &str = "alignSelf";
    /// `justifyContent`.
    pub const JUSTIFY_CONTENT: &str = "justifyContent";
    /// `paddingTop`.
    pub const PADDING_TOP: &str = "paddingTop";
    /// `paddingRight`.
    pub const PADDING_RIGHT: &str = "paddingRight";
    /// `paddingBottom`.
    pub const PADDING_BOTTOM: &str = "paddingBottom";
    /// `paddingLeft`.
    pub const PADDING_LEFT: &str = "paddingLeft";
    /// `marginTop`.
    pub const MARGIN_TOP: &str = "marginTop";
    /// `marginRight`.
    pub const MARGIN_RIGHT: &str = "marginRight";
    /// `marginBottom`.
    pub const MARGIN_BOTTOM: &str = "marginBottom";
    /// `marginLeft`.
    pub const MARGIN_LEFT: &str = "marginLeft";
    /// `width`.
    pub const WIDTH: &str = "width";
    /// `widthPercent`.
    pub const WIDTH_PERCENT: &str = "widthPercent";
    /// `height`.
    pub const HEIGHT: &str = "height";
    /// `minWidth`.
    pub const MIN_WIDTH: &str = "minWidth";
    /// `minWidthPercent`.
    pub const MIN_WIDTH_PERCENT: &str = "minWidthPercent";
    /// `minHeight`.
    pub const MIN_HEIGHT: &str = "minHeight";
    /// `maxWidth`.
    pub const MAX_WIDTH: &str = "maxWidth";
    /// `maxWidthPercent`.
    pub const MAX_WIDTH_PERCENT: &str = "maxWidthPercent";
    /// `maxHeight`.
    pub const MAX_HEIGHT: &str = "maxHeight";
    /// `color`.
    pub const COLOR: &str = "color";
    /// `backgroundColor`.
    pub const BACKGROUND_COLOR: &str = "backgroundColor";
    /// `fontWeight`.
    pub const FONT_WEIGHT: &str = "fontWeight";
    /// `fontSize`.
    pub const FONT_SIZE: &str = "fontSize";
    /// `fontStyle`.
    pub const FONT_STYLE: &str = "fontStyle";
    /// `fontFamily`.
    pub const FONT_FAMILY: &str = "fontFamily";
    /// `borderWidth`.
    pub const BORDER_WIDTH: &str = "borderWidth";
    /// `borderColor`.
    pub const BORDER_COLOR: &str = "borderColor";
    /// `borderRadius`.
    pub const BORDER_RADIUS: &str = "borderRadius";
    /// `accentColor`.
    pub const ACCENT_COLOR: &str = "accentColor";
    /// `caretColor`.
    pub const CARET_COLOR: &str = "caretColor";
    /// `scrollbarThumb`.
    pub const SCROLLBAR_THUMB: &str = "scrollbarThumb";
    /// `scrollbarTrack`.
    pub const SCROLLBAR_TRACK: &str = "scrollbarTrack";
    /// `scrollbarWidth`.
    pub const SCROLLBAR_WIDTH: &str = "scrollbarWidth";
    /// `textDecoration`.
    pub const TEXT_DECORATION: &str = "textDecoration";
    /// `cursor`.
    pub const CURSOR: &str = "cursor";
    /// `transitions`.
    pub const TRANSITIONS: &str = "transitions";
    /// `animationDuration`.
    pub const ANIMATION_DURATION: &str = "animationDuration";
    /// `animationDelay`.
    pub const ANIMATION_DELAY: &str = "animationDelay";
    /// `animationEasing`.
    pub const ANIMATION_EASING: &str = "animationEasing";
    /// `animationIterations`.
    pub const ANIMATION_ITERATIONS: &str = "animationIterations";
    /// `animationDirection`.
    pub const ANIMATION_DIRECTION: &str = "animationDirection";
    /// `animationFill`.
    pub const ANIMATION_FILL: &str = "animationFill";
    /// `keyframes`.
    pub const KEYFRAMES: &str = "keyframes";
    /// `parts`.
    pub const PARTS: &str = "parts";
}

/// The keys the engine reads itself and never sends: a container, a ratio, an animation's name.
pub mod engine {
    /// `containerType`.
    pub const CONTAINER_TYPE: &str = "containerType";
    /// `containerName`.
    pub const CONTAINER_NAME: &str = "containerName";
    /// `aspectRatio`.
    pub const ASPECT_RATIO: &str = "aspectRatio";
    /// `animationName`.
    pub const ANIMATION_NAME: &str = "animationName";

    /// Every engine key.
    pub(crate) const ALL: [&str; 4] =
        [CONTAINER_TYPE, CONTAINER_NAME, ASPECT_RATIO, ANIMATION_NAME];
}
