/** Transitions and animations: the keys of the `style` attribute's object that carry them. */
export const MOTION_KEYS = {
  STARTING_STYLE: "startingStyle",
  TRANSITIONS: "transitions",
  ANIMATION_DURATION: "animationDuration",
  ANIMATION_DELAY: "animationDelay",
  ANIMATION_EASING: "animationEasing",
  ANIMATION_ITERATIONS: "animationIterations",
  ANIMATION_DIRECTION: "animationDirection",
  ANIMATION_FILL: "animationFill",
  /** The names of the animations, by which the host tells one that goes on from one that starts. */
  ANIMATION_NAMES: "animationNames",
  ANIMATION_PLAY_STATE: "animationPlayState",
  ANIMATION_COMPOSITION: "animationComposition",
  ANIMATION_TIMELINE: "animationTimeline",
  ANIMATION_RANGE_START: "animationRangeStart",
  ANIMATION_RANGE_END: "animationRangeEnd",
  ANIMATION_TRIGGER: "animationTrigger",
  SCROLL_TIMELINE_NAME: "scrollTimelineName",
  SCROLL_TIMELINE_AXIS: "scrollTimelineAxis",
  VIEW_TIMELINE_NAME: "viewTimelineName",
  VIEW_TIMELINE_AXIS: "viewTimelineAxis",
  VIEW_TIMELINE_INSET: "viewTimelineInset",
  TIMELINE_SCOPE: "timelineScope",
  TIMELINE_TRIGGER_NAME: "timelineTriggerName",
  TIMELINE_TRIGGER_SOURCE: "timelineTriggerSource",
  TIMELINE_TRIGGER_ACTIVATION_RANGE_START: "timelineTriggerActivationRangeStart",
  TIMELINE_TRIGGER_ACTIVATION_RANGE_END: "timelineTriggerActivationRangeEnd",
  TIMELINE_TRIGGER_ACTIVE_RANGE_START: "timelineTriggerActiveRangeStart",
  TIMELINE_TRIGGER_ACTIVE_RANGE_END: "timelineTriggerActiveRangeEnd",
  TRIGGER_SCOPE: "triggerScope",
  KEYFRAMES: "keyframes",
  /** In a keyframe: a key's values on the way to the next keyframe, when they are not on a straight line. */
  PATHS: "paths",
  /** The keys whose color was not written in sRGB, which mix in Oklab. */
  OKLAB_COLORS: "oklabColors",
  INTERPOLATE_SIZE: "interpolateSize"
} as const;
