import { defineColors } from "intellij-svelte/entrypoints";
import type { ColorInformation } from "intellij-svelte/entrypoints";
import { matchRanges } from "intellij-svelte/language";

const HEX_COLOR = /#(?:[0-9a-f]{8}|[0-9a-f]{6})\b/iu;

function isHexColor(text: string): text is ColorInformation["color"] {
  return text.startsWith("#");
}

export const colors = defineColors({
  filePatterns: ["*.md"],
  run: ({ text }) =>
    matchRanges({
      text,
      pattern: HEX_COLOR
    }).flatMap(({ start, end, text: color }) =>
      isHexColor(color)
        ? [
            {
              start,
              end,
              color
            }
          ]
        : []
    ),
  present: ({ color }) => color.toUpperCase()
});
