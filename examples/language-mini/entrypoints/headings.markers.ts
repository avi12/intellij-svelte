import { defineMarkers } from "intellij-svelte/entrypoints";
import { setStatusBarMessage } from "intellij-svelte/ide";
import { matchRanges } from "intellij-svelte/language";

const HEADING = /^# .+$/mu;

export const markers = defineMarkers({
  filePatterns: ["*.md"],
  run({ text }) {
    return matchRanges({
      text,
      pattern: HEADING
    }).map(({ start, text: heading }) => ({
      offset: start,
      tooltip: "Run this section",
      onClick: ({ line }) => setStatusBarMessage(`Ran "${heading}" on line ${line + 1}`)
    }));
  }
});
