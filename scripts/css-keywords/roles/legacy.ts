// Properties of one browser alone, most of them gone: what their keywords did.
import type { RoleGroup } from "./group.ts";

export const LEGACY_ROLES: readonly RoleGroup[] = [
  {
    properties: /^-webkit-overflow-scrolling$/u,
    words: {
      touch: "Scrolls with momentum on a touch screen."
    }
  },
  {
    properties: /^-moz-background-clip$/u,
    words: {
      padding: "The background ends at the padding."
    }
  },
  {
    properties: /^-webkit-background-composite$/u,
    words: {
      border: "The background is composited out to the border.",
      padding: "The background is composited out to the padding."
    }
  },
  {
    properties: /^-moz-background-inline-policy$/u,
    words: {
      "bounding-box": "One background covers all lines of an inline element.",
      continuous: "The background runs on from one line to the next.",
      "each-box": "Each line of an inline element has a background of its own."
    }
  },
  {
    properties: /^-moz-binding$/u,
    words: {
      none: "No XBL binding is attached."
    }
  },
  {
    properties: /^-moz-border-(?:top|right|bottom|left)-colors$/u,
    words: {
      none: "The border has one color, from the border color."
    }
  },
  {
    properties: /^-moz-context-properties$/u,
    words: {
      none: "The image sees none of the properties of the element.",
      fill: "The image may use the element's fill.",
      "fill-opacity": "The image may use the element's fill opacity.",
      stroke: "The image may use the element's stroke.",
      "stroke-opacity": "The image may use the element's stroke opacity."
    }
  },
  {
    properties: /^-moz-float-edge$/u,
    words: {
      "padding-box": "The sizes include the content and the padding.",
      "border-box": "The sizes include the content, the padding and the border."
    }
  },
  {
    properties: /^-moz-stack-sizing$/u,
    words: {
      ignore: "The size of a XUL stack does not count this child.",
      "stretch-to-fit": "A XUL stack is as large as this child needs."
    }
  },
  {
    properties: /^-moz-text-blink$/u,
    words: {
      none: "The text does not blink.",
      blink: "The text blinks."
    }
  },
  {
    properties: /^-moz-user-focus$/u,
    words: {
      "select-after": "Focus moves to after the element.",
      "select-before": "Focus moves to before the element.",
      "select-menu": "The element takes the focus as a menu does.",
      "select-same": "Focus goes to where it was in the element.",
      "select-all": "Focus selects all of the element."
    }
  },
  {
    properties: /^-moz-user-input$/u,
    words: {
      enabled: "The element takes input from the user.",
      disabled: "The element takes no input from the user."
    }
  },
  {
    properties: /^-(?:moz|ms)-user-select$/u,
    words: {
      element: "A selection that starts in the element stays in it.",
      elements: "The user selects whole elements, not text.",
      toggle: "A click selects the element or takes the selection away.",
      "-moz-all": "A click in the element selects all of it.",
      "-moz-none": "The text cannot be selected, but children may allow it again."
    }
  },
  {
    properties: /^-webkit-user-drag$/u,
    words: {
      auto: "The browser decides whether the element can be dragged, as it does for images and links.",
      element: "The whole element can be dragged, not the text in it.",
      none: "The element cannot be dragged."
    }
  },
  {
    properties: /^-moz-window-dragging$/u,
    words: {
      drag: "Dragging the element moves the window.",
      "no-drag": "Dragging the element does not move the window."
    }
  },
  {
    properties: /^-moz-window-shadow$/u,
    words: {
      default: "The window has the shadow of its kind.",
      menu: "The window has the shadow of a menu.",
      tooltip: "The window has the shadow of a tooltip.",
      sheet: "The window has the shadow of a macOS sheet.",
      none: "The window has no shadow."
    }
  },
  {
    properties: /^-ms-(?:content-zoom-snap|scroll-snap)/u,
    words: {
      snapInterval: "Snap points at an even distance, from a first one on: snapInterval(0%, 100%).",
      snapList: "Snap points at the places given, snapList(100%, 200%).",
      none: "Scrolling ignores the snap points.",
      mandatory: "Scrolling always ends on a snap point.",
      proximity: "Scrolling ends on a snap point when it stops near one."
    }
  },
  {
    properties: /^-ms-grid-(?:column|row)$/u,
    words: {
      start: "Counts the lines of the grid from its start.",
      end: "Counts the lines of the grid from its end."
    }
  },
  {
    properties: /^-ms-grid-(?:columns|rows)$/u,
    words: {
      "auto-fill": "Fills the container with as many tracks as fit, keeping empty ones.",
      "auto-fit": "Fills the container with as many tracks as fit, then collapses the empty ones.",
      minmax: "A size range: at least the first value, at most the second.",
      "fit-content": "Fits the content, but never past the size given.",
      repeat: "Repeats a list of tracks a number of times."
    }
  },
  {
    properties: /^-ms-ime-align$/u,
    words: {
      auto: "The input method's window opens where the platform puts it.",
      after: "The input method's window opens after the text being written."
    }
  },
  {
    properties: /^-ms-interpolation-mode$/u,
    words: {
      bicubic: "Scaled images are smoothed.",
      "nearest-neighbor": "Scaled images keep hard pixels."
    }
  },
  {
    properties: /^-ms-scroll-chaining$/u,
    words: {
      chained: "Scrolling past the end goes on in the container around it.",
      none: "Scrolling past the end only bounces."
    }
  },
  {
    properties: /^-ms-scroll-limit(?:-[xy]-max)?$/u,
    words: {
      auto: "Scrolling ends where the content does."
    }
  },
  {
    properties: /^-ms-scroll-rails$/u,
    words: {
      railed: "A pan that starts along one axis stays on it.",
      none: "A pan moves freely along both axes."
    }
  },
  {
    properties: /^-ms-scroll-translation$/u,
    words: {
      "vertical-to-horizontal": "The mouse wheel scrolls sideways where there is nothing to scroll down.",
      none: "The mouse wheel scrolls up and down only."
    }
  },
  {
    properties: /^-ms-zoom-animation$/u,
    words: {
      default: "Zooming is animated.",
      none: "Zooming is not animated."
    }
  },
  {
    properties: /^-ms-writing-mode$/u,
    words: {
      "bt-lr": "Text runs from bottom to top, and lines follow from left to right.",
      "bt-rl": "Text runs from bottom to top, and lines follow from right to left.",
      "lr-bt": "Text runs from left to right, and lines follow from bottom to top.",
      "rl-bt": "Text runs from right to left, and lines follow from bottom to top.",
      "rl-tb": "Text runs from right to left, and lines follow from top to bottom.",
      "tb-lr": "Text runs from top to bottom, and lines follow from left to right."
    }
  },
  {
    properties: /^-webkit-column-break-(?:after|before|inside)$/u,
    words: {
      region: "Always starts a new CSS region here.",
      "avoid-region": "Avoids starting a new CSS region here."
    }
  },
  {
    properties: /^-webkit-line-break$/u,
    words: {
      "after-white-space": "Lines may break after any white space."
    }
  },
  {
    properties: /^-webkit-margin-(?:top-|bottom-)?collapse$/u,
    words: {
      collapse: "The margin is joined with the one next to it.",
      discard: "The margin is left out where it meets another.",
      separate: "The margin stays apart from the one next to it."
    }
  },
  {
    properties: /^-webkit-nbsp-mode$/u,
    words: {
      normal: "A line never breaks at a no-break space.",
      space: "A line may break at a no-break space as at any other."
    }
  },
  {
    properties: /^-webkit-overflow-scrolling$/u,
    words: {
      auto: "Scrolling stops as soon as the finger leaves the screen."
    }
  }
];
