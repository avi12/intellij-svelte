// Alignment, sizes, grids and the other ways boxes are laid out.
import type { RoleGroup } from "./group.ts";

export const LAYOUT_ROLES: readonly RoleGroup[] = [
  {
    properties: /^grid-template(?:-columns|-rows)?$|^grid-auto-(?:columns|rows)$/u,
    words: {
      minmax: "A size range: at least the first value, at most the second.",
      "fit-content": "Fits the content, but never past the available space.",
      "auto-fill": "Fills the row with as many tracks as fit, keeping empty ones.",
      "auto-fit": "Fills the row with as many tracks as fit, then collapses the empty ones.",
      "min-content": "The smallest size the content fits in without overflowing.",
      "max-content": "The size of the content laid out without wrapping."
    }
  },
  {
    properties: /^(?:-ms-)?grid-(?:columns|rows)$/u,
    words: {
      "min-content": "The smallest size the content fits in without overflowing.",
      "max-content": "The size of the content laid out without wrapping."
    }
  },
  {
    properties: /(?:^|-)(?:align|justify|place)-(?:content|items|self|tracks)$/u,
    words: {
      first: "With baseline: aligns the first lines of text.",
      last: "With baseline: aligns the last lines of text.",
      "flow-start":
        "Aligns to the side where the container starts placing its items, such as the main-start side of a flex container.",
      "flow-end":
        "Aligns to the side where the container ends placing its items, such as the main-end side of a flex container."
    }
  },
  {
    properties: /^(?:align|justify|place)-self$/u,
    words: {
      normal: "What the layout does by itself: stretch in a grid, start for a box with a size of its own."
    }
  },
  {
    properties: /^(?:align|justify)-items$/u,
    words: {
      normal: "What the layout does by itself: stretch, except for boxes with a size or a shape of their own."
    }
  },
  {
    properties: /^place-items$/u,
    words: {
      normal: "What the layout does by itself: stretch in a grid, start for a box with a size of its own.",
      stretch: "Items without a size of their own fill their area in both axes.",
      baseline: "Aligns the items by their first lines of text.",
      center: "Centers each item in its area in both axes.",
      start: "Places each item at the start of its area in both axes.",
      end: "Places each item at the end of its area in both axes.",
      "self-start": "Places each item at the start of its area, by the item's own writing direction.",
      "self-end": "Places each item at the end of its area, by the item's own writing direction.",
      "flex-start": "Places each item at the main-start and cross-start side of a flex container.",
      "flex-end": "Places each item at the main-end and cross-end side of a flex container.",
      "anchor-center": "Centers a positioned item on its default anchor in both axes.",
      safe: "Written before a place: an item too large for its area starts at the start side, so none of it is out of reach.",
      unsafe: "Written before a place: the place is kept even when the item overflows its area."
    }
  },
  {
    properties: /^place-self$/u,
    words: {
      start: "Places the item at the start of its area in both axes.",
      end: "Places the item at the end of its area in both axes."
    }
  },
  {
    properties: /^place-content$/u,
    words: {
      normal: "The rows and columns are laid out as if no alignment was set, which stretches the auto ones."
    }
  },
  {
    properties: /^(?:max-|min-)?(?:block-size|height|inline-size|size|width)$|^size$|^flex(?:-basis)?$/u,
    words: {
      stretch: "As large as the room left by the containing block, with the margins inside it.",
      "min-content": "As small as the content allows without overflowing.",
      "max-content": "As large as the content is when nothing in it wraps.",
      "fit-content": "As large as the content, but no larger than the room there is."
    }
  },
  {
    properties: /^min-(?:block-size|height|inline-size|size|width)$/u,
    words: {
      auto: "No lower limit, except in a flex or grid container, where it is as small as the content allows."
    }
  },
  {
    properties: /^size$/u,
    words: {
      auto: "The browser chooses the size, by the content and the paper of a printed page."
    }
  },
  {
    properties: /^inset(?:-|$)/u,
    words: {
      auto: "The offset comes from the other side or from where the box would be by itself."
    }
  },
  {
    properties: /^contain-intrinsic-/u,
    words: {
      auto: "Remembers the size the element last had while it was drawn, and uses that."
    }
  },
  {
    properties: /^container(?:-name)?$/u,
    words: {
      none: "The container has no name, so only a query without a name finds it."
    }
  },
  {
    properties: /^container(?:-type)?$/u,
    words: {
      normal: "The element answers style queries, but no query of its size.",
      anchored: "Descendants can ask which position fallback the element uses, with anchored()."
    }
  },
  {
    properties: /^column-height$/u,
    words: {
      auto: "The columns are as tall as the container and its content make them."
    }
  },
  {
    properties: /^column-wrap$/u,
    words: {
      auto: "Columns wrap to a new row when a column height is set, and overflow otherwise."
    }
  },
  {
    properties: /^flex-flow$/u,
    words: {
      balance: "Wraps the items onto lines that are as equal in length as possible."
    }
  },
  {
    properties: /^grid$|^grid-template$/u,
    words: {
      repeat: "Repeats a list of tracks, repeat(3, 1fr)."
    }
  },
  {
    properties: /^grid-template-(?:columns|rows)$/u,
    words: {
      repeat: "Repeats a list of tracks a number of times, or as often as fits."
    }
  },
  {
    properties: /^grid$/u,
    words: {
      "auto-flow": "Lets the grid add rows or columns as items need them, in the direction written.",
      subgrid: "Takes the tracks of the parent grid the element spans."
    }
  },
  {
    properties: /^grid-gap$/u,
    words: {
      normal: "No gap between the rows and columns of a grid."
    }
  },
  {
    properties: /^fit-tolerance$/u,
    words: {
      normal: "Tracks count as equal within 1em in grid lanes, and exactly in any other layout.",
      infinite: "Every track counts as equal, so the items fill them strictly in order."
    }
  },
  {
    properties: /^masonry-auto-flow$/u,
    words: {
      pack: "Each item goes to the track with the most room.",
      next: "Each item goes to the track after the last one filled.",
      "definite-first": "Items placed by hand are laid out before the others.",
      ordered: "All items are laid out in document order."
    }
  },
  {
    properties: /^margin-trim$/u,
    words: {
      "in-flow": "An older draft: trims the margins of the boxes in the flow next to the edges.",
      all: "An older draft: trims the margins next to every edge, floats included."
    }
  },
  {
    properties: /^reading-flow$/u,
    words: {
      normal: "The Tab key and screen readers follow the order of the document."
    }
  },
  {
    properties: /^display$/u,
    words: {
      math: "Lays the element out as a formula of MathML.",
      "inline-list-item": "An inline box with a list marker of its own.",
      "-moz-deck": "Old Firefox: a XUL deck, which shows one of its children at a time.",
      "-moz-grid": "Old Firefox: a XUL grid of rows and columns.",
      "-moz-grid-group": "Old Firefox: a group of rows or columns of a XUL grid.",
      "-moz-grid-line": "Old Firefox: one row or column of a XUL grid.",
      "-moz-groupbox": "Old Firefox: a XUL box with a border and a caption.",
      "-moz-inline-grid": "Old Firefox: a XUL grid that flows with the text.",
      "-moz-inline-stack": "Old Firefox: a XUL stack that flows with the text.",
      "-moz-marker": "Old Firefox: a list marker beside the box.",
      "-moz-popup": "Old Firefox: a XUL popup above the page.",
      "-moz-stack": "Old Firefox: a XUL stack, whose children lie on top of each other."
    }
  },
  {
    properties: /^frame-sizing$/u,
    words: {
      auto: "The frame has the default size, whatever is in it."
    }
  },
  {
    properties: /^page$/u,
    words: {
      auto: "The element prints on the page of its nearest ancestor that names one."
    }
  },
  {
    properties: /^page-margin-safety$/u,
    words: {
      none: "The page margins are used as written.",
      clamp: "The page margins grow to at least what the printer cannot print on.",
      add: "What the printer cannot print on is added to the page margins."
    }
  },
  {
    properties: /^page-orientation$/u,
    words: {
      upright: "The page shows as it was laid out.",
      "rotate-left": "The page is turned a quarter to the left when shown.",
      "rotate-right": "The page is turned a quarter to the right when shown."
    }
  }
];
