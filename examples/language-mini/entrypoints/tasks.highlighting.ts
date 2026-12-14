import { defineHighlighting } from "intellij-svelte/entrypoints";
import { FontStyle } from "intellij-svelte/enums";
import { matchRanges } from "intellij-svelte/language";

const DONE = /^- \[x\] .+$/gmu;
const OPEN = /^- \[ \]/gmu;
const MENTION = /@\w+/gu;

/**
 * Semantic highlighting of the task lists in notes, which have no grammar: done tasks fade, open boxes stand out and
 * mentions take the IDE's own metadata color. The first two are keys of Settings > Editor > Color Scheme > Language
 * Mini, which the user can recolor.
 */
export const highlighting = defineHighlighting({
  filePatterns: ["*.md"],
  styles: {
    doneTask: {
      inheritsFrom: "DEFAULT_LINE_COMMENT",
      fontStyle: FontStyle.ITALIC
    },
    openBox: {
      inheritsFrom: "DEFAULT_KEYWORD",
      foreground: "light-dark(#b35900, #ffb366)",
      fontStyle: FontStyle.BOLD
    }
  },
  run: ({ text }) => [
    ...matchRanges({
      text,
      pattern: DONE
    }).map(({ start, end }) => ({
      start,
      end,
      style: "doneTask" as const
    })),
    ...matchRanges({
      text,
      pattern: OPEN
    }).map(({ start, end }) => ({
      start,
      end,
      style: "openBox" as const
    })),
    ...matchRanges({
      text,
      pattern: MENTION
    }).map(({ start, end }) => ({
      start,
      end,
      style: "DEFAULT_METADATA" as const
    }))
  ]
});
