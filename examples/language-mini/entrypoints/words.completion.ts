import { defineCompletion } from "intellij-svelte/entrypoints";

const WORDS: Readonly<Record<string, string>> = {
  TODO: "Something left to do; the inspection underlines it",
  DONE: "Something that was to do",
  NOTE: "A remark for whoever reads this next"
};

export const completion = defineCompletion({
  filePatterns: ["*.md"],
  run() {
    return Object.entries(WORDS).map(([label, meaning]) => ({
      label,
      detail: "marker",
      documentation: `<p><b>${label}</b></p><p>${meaning}</p>`
    }));
  }
});
