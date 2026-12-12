import { cssValuePreviews, defineCursors } from "intellij-svelte/css/previews";
import { defineCompletion } from "intellij-svelte/entrypoints";

const EYEDROPPER_HOTSPOT_Y = 14;

// A cursor the stylesheet can name after `cursor:`; hovers and completion draw it
defineCursors({
  "-app-eyedropper": {
    image: {
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><circle cx="8" cy="8" r="6"/></svg>'
    },
    hotspot: {
      x: 2,
      y: EYEDROPPER_HOTSPOT_Y
    },
    description: "Picks a colour from the page"
  }
});

// Pictures beside the values the IDE offers after `property:`: cursors, borders, easing curves, display...
export const completion = defineCompletion({
  filePatterns: ["*.css", "*.svelte"],
  triggerCharacters: [":", " "],
  run: ({ text, path, offset }) =>
    cssValuePreviews({
      text,
      path,
      offset
    })
});
