// Animations, timelines, transitions of the page, and scrolling.
import type { RoleGroup } from "./group.ts";

export const MOTION_ROLES: readonly RoleGroup[] = [
  {
    properties: /^scroll-snap-type$/u,
    words: {
      mandatory: "The scroll container must always rest on a snap position.",
      proximity: "The scroll container may rest on a snap position when it ends near one."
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
  },
  {
    properties: /^(?:animation-range|timeline-trigger)(?:-|$)/u,
    words: {
      cover: "The whole way the element is in view, from its first edge coming in to its last one leaving.",
      contain: "The part of the way where all of the element is in view, or where it fills the view.",
      entry: "The part of the way where the element comes into view.",
      exit: "The part of the way where the element leaves the view.",
      "entry-crossing": "The part of the way where the element crosses the edge it comes in by.",
      "exit-crossing": "The part of the way where the element crosses the edge it leaves by."
    }
  },
  {
    properties: /^timeline-trigger(?:-activation-range)?$/u,
    words: {
      normal: "The trigger works along the whole timeline.",
      auto: "The trigger stays active in the same range that activates it."
    }
  },
  {
    properties: /^timeline-trigger-activation-range-start$/u,
    words: {
      normal: "The range starts where the timeline does."
    }
  },
  {
    properties: /^timeline-trigger-activation-range-end$/u,
    words: {
      normal: "The range ends where the timeline does."
    }
  },
  {
    properties: /^animation$/u,
    words: {
      auto: "The animation runs by the time of the page, for as long as its timeline says."
    }
  },
  {
    properties: /^animation-trigger$/u,
    words: {
      "play-once": "Plays the animation the first time the trigger fires, and never again.",
      "play-forwards": "Plays the animation forwards when the trigger fires.",
      "play-backwards": "Plays the animation backwards when the trigger fires."
    }
  },
  {
    properties: /^(?:scroll|view)-timeline(?:-axis)?$/u,
    words: {
      block: "Follows the scrolling along the block axis, the one lines stack in.",
      inline: "Follows the scrolling along the inline axis, the one text runs in.",
      x: "Follows the horizontal scrolling.",
      y: "Follows the vertical scrolling."
    }
  },
  {
    properties: /^rotate$/u,
    words: {
      x: "Turns the element about the horizontal axis.",
      y: "Turns the element about the vertical axis.",
      z: "Turns the element about the axis that points at the viewer, as a plain angle does."
    }
  },
  {
    properties: /^view-transition-group$/u,
    words: {
      normal: "The group nests in the closest group around it that holds others.",
      contain: "The group holds the groups of the elements inside it.",
      nearest: "The group nests in the group of the closest ancestor that has one."
    }
  },
  {
    properties: /^view-transition-scope$/u,
    words: {
      none: "The view transition names inside are seen by the whole page.",
      all: "The view transition names inside are seen only by transitions of this element."
    }
  },
  {
    properties: /^navigation$/u,
    words: {
      auto: "The page takes part in view transitions between pages of the same site.",
      none: "The page takes no part in view transitions between pages."
    }
  },
  {
    properties: /^scroll-marker-group$/u,
    words: {
      links: "The markers work as a list of links, each with its own tab stop.",
      tabs: "The markers work as tabs, one of which is chosen."
    }
  },
  {
    properties: /^scroll-snap-type$/u,
    words: {
      pair: "Snaps in both axes at once, to a point of one element."
    }
  },
  {
    properties: /^scroll-snap-type-[xy]$/u,
    words: {
      none: "Obsolete: the scroll container ignores snap positions along this axis.",
      mandatory: "Obsolete: the scroll container always rests on a snap position along this axis.",
      proximity: "Obsolete: the scroll container may rest on a snap position along this axis when it ends near one."
    }
  },
  {
    properties: /^scroll-snap-points-[xy]$/u,
    words: {
      repeat: "Obsolete: snap positions at an even distance, repeat(100px)."
    }
  },
  {
    properties: /^scroll-axis-lock$/u,
    words: {
      auto: "A scroll that starts along one axis stays on it.",
      none: "A scroll moves freely along both axes at once."
    }
  },
  {
    properties: /^scrollbar-color$/u,
    words: {
      auto: "The scrollbar has the colors of the platform."
    }
  },
  {
    properties: /^scrollbar-gutter$/u,
    words: {
      auto: "There is room for the scrollbar only while it shows."
    }
  },
  {
    properties: /^touch-action$/u,
    words: {
      "cross-slide-x": "Old Internet Explorer: a short sideways slide selects or drags the element.",
      "cross-slide-y": "Old Internet Explorer: a short slide up or down selects or drags the element.",
      "double-tap-zoom": "Old Internet Explorer: a double tap zooms the page."
    }
  },
  {
    properties: /^window-drag$/u,
    words: {
      none: "Dragging the element does not move the window.",
      move: "Dragging the element moves the window, as a title bar does."
    }
  },
  {
    properties: /^inherits$/u,
    words: {
      true: "The custom property takes the value of the parent element when it is not set.",
      false: "The custom property takes its initial value when it is not set."
    }
  }
];
