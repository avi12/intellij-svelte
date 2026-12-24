//! The keys of the `style` attribute's object, and the ones the engine keeps to itself.

pub mod wire;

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

    /// Every engine key.
    pub(crate) const ALL: [&str; 9] = [
        CONTAINER_TYPE,
        CONTAINER_NAME,
        ASPECT_RATIO,
        ANIMATION_NAME,
        TRANSITION_PROPERTY,
        TRANSITION_DURATION,
        TRANSITION_EASING,
        TRANSITION_DELAY,
        TRANSITION_BEHAVIOR,
    ];
}
