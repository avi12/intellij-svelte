import { defineEditorPreviews } from "intellij-svelte/entrypoints";
import { matchRanges } from "intellij-svelte/language";

const DOT =
  '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><circle cx="6" cy="6" r="5" fill="#00e5ff"/></svg>';

// A picture after each `(dot)`, characters after each `(sum)`, and a monospace face on each `` `code` `` span
export const previews = defineEditorPreviews({
  filePatterns: ["*.md"],
  find: ({ text }) => [
    ...matchRanges({
      text,
      pattern: /\(dot\)/u
    }).map(({ start, end }) => ({
      range: {
        start,
        end
      },
      image: {
        svg: DOT
      },
      hover: "A picture drawn beside the text"
    })),
    ...matchRanges({
      text,
      pattern: /\(sum\)/u
    }).map(({ start, end }) => ({
      range: {
        start,
        end
      },
      text: " = 42",
      hover: "Characters drawn beside the text"
    })),
    ...matchRanges({
      text,
      pattern: /`[^`\n]+`/u
    }).map(({ start, end }) => ({
      range: {
        start,
        end
      },
      fontFamily: "JetBrains Mono"
    }))
  ]
});
