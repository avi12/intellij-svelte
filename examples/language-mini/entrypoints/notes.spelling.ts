import { defineSpelling } from "intellij-svelte/entrypoints";
import { matchRanges } from "intellij-svelte/language";

// Wiki links name files and code spans hold code: the spellchecker leaves both alone
const NOT_PROSE = /\[\[[^\]]*\]\]|`[^`]*`/u;

export const spelling = defineSpelling({
  words: ["todo", "todos", "wiki"],
  filePatterns: ["*.md"],
  run: ({ text }) => ({
    ignore: matchRanges({
      text,
      pattern: NOT_PROSE
    })
  })
});
