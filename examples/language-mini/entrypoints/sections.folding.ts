import { defineFolding } from "intellij-svelte/entrypoints";
import { matchRanges } from "intellij-svelte/language";

const SECTION = /^## .*$(?:\n(?!## ).*$)*/mu;

export const folding = defineFolding({
  filePatterns: ["*.md"],
  run({ text }) {
    return matchRanges({
      text,
      pattern: SECTION
    }).map(({ start, end, text: section }) => ({
      start,
      end,
      placeholder: `${section.split("\n", 1)[0]} ...`
    }));
  }
});
