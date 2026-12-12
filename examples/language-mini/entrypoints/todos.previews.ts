import { defineEditorPreviews } from "intellij-svelte/entrypoints";
import { matchRanges } from "intellij-svelte/language";

import { keepTodoPreviews } from "./toggle-todos.action.ts";

const HEX_COLOR = /#[0-9a-f]{6}\b/iu;

// Every TODO line gets a tinted background, an error stripe mark and a hover; every hex colour a square of it
export const previews = defineEditorPreviews({
  filePatterns: ["*.md"],
  types: {
    todo: {
      background: "light-dark(#ffaa0022, #ffaa0033)",
      stripeColor: "#ffaa00",
      gutterIcon: "AllIcons.General.TodoDefault"
    }
  },
  find: ({ text }) => [
    ...matchRanges({
      text,
      pattern: /TODO.*$/mu
    }).map(({ start, end }) => ({
      range: {
        start,
        end
      },
      type: "todo" as const,
      placement: "range" as const,
      hover: "Still to do"
    })),
    ...matchRanges({
      text,
      pattern: HEX_COLOR
    }).map(({ start, end, text: color }) => ({
      range: {
        start,
        end
      },
      color,
      hover: `The colour ${color.toLowerCase()}`
    }))
  ],
  onPreviews: keepTodoPreviews
});
