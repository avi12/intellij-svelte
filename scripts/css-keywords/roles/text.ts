// Fonts, lines of text and the marks drawn on them.
import type { RoleGroup } from "./group.ts";

export const TEXT_ROLES: readonly RoleGroup[] = [
  {
    properties: /^font-display$/u,
    words: {
      swap: "Shows text in a fallback font at once and swaps in the web font when it loads.",
      fallback: "Shows a fallback font for a short time and swaps in the web font only if it loads quickly.",
      optional: "Uses the web font only if it is already available, and never swaps it in later."
    }
  },
  {
    properties: /(?:^|-)font-feature-settings$/u,
    words: {
      on: "Turns the feature on.",
      off: "Turns the feature off."
    }
  },
  {
    properties: /user-modify$/u,
    words: {
      "read-only": "The user cannot edit the content.",
      "read-write": "The user can edit the content.",
      "write-only": "The user can enter content but not read it."
    }
  },
  {
    properties: /^alignment-baseline$/u,
    words: {
      "text-before-edge": "Aligns to the top of the text.",
      "text-after-edge": "Aligns to the bottom of the text."
    }
  },
  {
    properties: /^font-display$/u,
    words: {
      auto: "The browser chooses how to show text while the web font loads, most often as block does.",
      block: "Hides the text for a short time while the web font loads, then shows a fallback font until it is there."
    }
  },
  {
    properties: /^font(?:-family)?$/u,
    words: {
      emoji: "A font whose emoji are drawn in color.",
      math: "A font made for formulas, with tall brackets and operators."
    }
  },
  {
    properties: /^font-smooth$/u,
    words: {
      auto: "The browser decides whether the edges of letters are smoothed.",
      never: "The edges of letters are not smoothed.",
      always: "The edges of letters are always smoothed."
    }
  },
  {
    properties: /^font-variant(?:-alternates)?$/u,
    words: {
      stylistic: "Turns on a stylistic alternate of the font by the name given, stylistic(name).",
      styleset: "Turns on stylistic sets of the font by the names given, styleset(name).",
      "character-variant": "Turns on variants of single characters by the names given, character-variant(name).",
      swash: "Turns on swashes, letters with flourishes, by the name given, swash(name).",
      ornaments: "Turns on the font's ornaments by the name given, ornaments(name).",
      annotation: "Turns on annotated forms, such as circled digits, by the name given, annotation(name)."
    }
  },
  {
    properties: /^caret(?:-shape)?$/u,
    words: {
      auto: "The browser chooses the caret, most often a thin bar."
    }
  },
  {
    properties: /^hanging-punctuation$/u,
    words: {
      "force-end": "A full stop or comma at the end of a line always hangs outside it."
    }
  },
  {
    properties: /^initial-letter-align$/u,
    words: {
      auto: "Aligns the large letter by the baselines of the text's script.",
      alphabetic: "Aligns the large letter to the tops of capitals and the line letters sit on.",
      hanging: "Aligns the large letter to the line that scripts such as Devanagari hang from.",
      ideographic: "Aligns the large letter to the top and bottom edges of Chinese, Japanese and Korean characters."
    }
  },
  {
    properties: /^max-lines$/u,
    words: {
      none: "There is no limit to the number of lines."
    }
  },
  {
    properties: /^ruby-merge$/u,
    words: {
      separate: "Each annotation stays above its own characters.",
      collapse: "Annotations next to each other are joined and laid out as one.",
      auto: "The browser decides whether annotations are joined, by the room there is."
    }
  },
  {
    properties: /^ruby-position$/u,
    words: {
      inline: "The annotation comes after its text on the same line, in brackets when the browser has any."
    }
  },
  {
    properties: /^text-align-last$/u,
    words: {
      "match-parent": "The last line takes the parent's alignment, with start and end read by the parent's direction."
    }
  },
  {
    properties: /^text-box(?:-trim)?$/u,
    words: {
      none: "No space is trimmed above or below the text."
    }
  },
  {
    properties: /^text-box$/u,
    words: {
      normal: "The space above and below the text stays, as when nothing is set.",
      auto: "Trims to the edges line-fit-edge sets."
    }
  },
  {
    properties: /^text-box-edge$/u,
    words: {
      auto: "Trims to the edges line-fit-edge sets."
    }
  },
  {
    properties: /^text-box(?:-edge)?$/u,
    words: {
      text: "Trims to the font's own top or bottom edge.",
      cap: "Trims the top to the height of capital letters.",
      ex: "Trims the top to the height of small letters such as x.",
      alphabetic: "Trims the bottom to the line letters sit on.",
      ideographic: "Trims to the edge of the square that Chinese, Japanese and Korean characters fill.",
      "ideographic-ink": "Trims to where the ink of Chinese, Japanese and Korean characters starts."
    }
  },
  {
    properties: /^text-combine-upright$/u,
    words: {
      digits: "Sets a run of digits side by side in the room of one character of vertical text."
    }
  },
  {
    properties: /^text-decoration$/u,
    words: {
      auto: "The browser chooses how thick the line is."
    }
  },
  {
    properties: /^text-decoration-skip-spaces$/u,
    words: {
      none: "The line runs on under every space.",
      all: "The line leaves out every space.",
      start: "The line leaves out the spaces at the start of a line.",
      end: "The line leaves out the spaces at the end of a line."
    }
  },
  {
    properties: /^text-fit$/u,
    words: {
      none: "The text keeps its font size."
    }
  },
  {
    properties: /^text-justify$/u,
    words: {
      "distribute-all-lines": "Old Internet Explorer: spreads the characters of every line, the last one included.",
      newspaper: "Old Internet Explorer: widens and narrows the room between letters and between words."
    }
  },
  {
    properties: /^text-underline-position$/u,
    words: {
      above: "The line is drawn above the text."
    }
  },
  {
    properties: /^(?:vertical-align|baseline-shift)$/u,
    words: {
      top: "Aligns the top of the element with the top of the whole line.",
      center: "Aligns the center of the element with the center of the whole line.",
      bottom: "Aligns the bottom of the element with the bottom of the whole line.",
      baseline: "The element is not raised or lowered."
    }
  },
  {
    properties: /^vertical-align$/u,
    words: {
      first: "Aligns the element by the baseline of its first line of text.",
      last: "Aligns the element by the baseline of its last line of text.",
      alphabetic: "Aligns by the line letters sit on.",
      central: "Aligns by the middle of the square that Chinese, Japanese and Korean characters fill.",
      ideographic: "Aligns by the bottom of the square that Chinese, Japanese and Korean characters fill.",
      mathematical: "Aligns by the line that minus signs and fractions are drawn on.",
      hanging: "Aligns by the line that scripts such as Devanagari hang from.",
      "-webkit-baseline-middle": "Old WebKit: aligns the middle of the element with the baseline of the parent."
    }
  },
  {
    properties: /^alignment-baseline$/u,
    words: {
      hanging: "Aligns to the line that scripts such as Devanagari hang from."
    }
  },
  {
    properties: /^(?:-webkit-)?user-select$/u,
    words: {
      auto: "Follows the parent when that is all or none; otherwise the text can be selected."
    }
  },
  {
    properties: /^white-space(?:-collapse)?$/u,
    words: {
      "break-spaces": "Keeps every space, also at the end of a line, and a line may break after each one."
    }
  },
  {
    properties: /^white-space$/u,
    words: {
      nowrap: "Spaces are collapsed and lines break only where the text says so.",
      wrap: "Lines break where they have to fit the box."
    }
  },
  {
    properties: /^white-space(?:-trim)?$/u,
    words: {
      none: "The white space around and inside the edges of the element stays.",
      "discard-before": "Removes the white space right before the element.",
      "discard-after": "Removes the white space right after the element.",
      "discard-inner": "Removes the white space at the start and at the end inside the element."
    }
  },
  {
    properties: /^math-depth$/u,
    words: {
      add: "Adds the number given to the depth of the parent, add(1)."
    }
  }
];
