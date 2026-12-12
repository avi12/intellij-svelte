import { defineMarkers } from "intellij-svelte/entrypoints";
import { matchRanges } from "intellij-svelte/language";

const TODO = /\bTODO\b.*$/mu;

export const markers = defineMarkers({
  filePatterns: ["*.md"],
  run({ text }) {
    return matchRanges({
      text,
      pattern: TODO
    }).map(({ start, text: todo }) => ({
      offset: start,
      icon: "AllIcons.General.Warning",
      popup: `<b>Still to do</b><br><img src="AllIcons.General.Information"> ${todo}`
    }));
  }
});
