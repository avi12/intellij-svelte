//! The keys of the `style` attribute's object, and the ones the engine keeps to itself.

pub mod wire;

/// The keys the engine reads itself and never sends: a container, a ratio, an animation's name.
pub mod engine {
    /// `containerType`.
    pub const CONTAINER_TYPE: &str = "containerType";
    /// `containerName`.
    pub const CONTAINER_NAME: &str = "containerName";
    /// `zoom`.
    pub const ZOOM: &str = "zoom";
    /// `animationName`.
    pub const ANIMATION_NAME: &str = "animationName";
    /// `transitionProperty`.
    pub const TRANSITION_PROPERTY: &str = "transitionProperty";
    /// `transitionDuration`.
    pub const TRANSITION_DURATION: &str = "transitionDuration";
    /// `transitionEasing`.
    pub const TRANSITION_EASING: &str = "transitionEasing";
    /// `transitionDelay`.
    pub const TRANSITION_DELAY: &str = "transitionDelay";
    /// `transitionBehavior`.
    pub const TRANSITION_BEHAVIOR: &str = "transitionBehavior";
    /// `contentValue`.
    pub const CONTENT_VALUE: &str = "contentValue";
    /// `quotes`.
    pub const QUOTES: &str = "quotes";
    /// `counterReset`.
    pub const COUNTER_RESET: &str = "counterReset";
    /// `counterIncrement`.
    pub const COUNTER_INCREMENT: &str = "counterIncrement";
    /// `counterSet`.
    pub const COUNTER_SET: &str = "counterSet";
    /// `listStyleType`.
    pub const LIST_STYLE_TYPE: &str = "listStyleType";
    /// `listStylePosition`.
    pub const LIST_STYLE_POSITION: &str = "listStylePosition";
    /// `listStyleImage`.
    pub const LIST_STYLE_IMAGE: &str = "listStyleImage";

    /// Every engine key.
    pub(crate) const ALL: [&str; 17] = [
        CONTAINER_TYPE,
        CONTAINER_NAME,
        ZOOM,
        ANIMATION_NAME,
        TRANSITION_PROPERTY,
        TRANSITION_DURATION,
        TRANSITION_EASING,
        TRANSITION_DELAY,
        TRANSITION_BEHAVIOR,
        CONTENT_VALUE,
        QUOTES,
        COUNTER_RESET,
        COUNTER_INCREMENT,
        COUNTER_SET,
        LIST_STYLE_TYPE,
        LIST_STYLE_POSITION,
        LIST_STYLE_IMAGE,
    ];
}
