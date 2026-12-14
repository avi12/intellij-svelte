import { defineEditorActions } from "intellij-svelte/entrypoints";
import { matchRanges } from "intellij-svelte/language";

const PARAGRAPH = /^(?:.+\n?)+/mu;
const LIST_ITEM = /^- .*$/mu;
const SENTENCE = /[^.!?\n]+[.!?]?/u;

export const editorActions = defineEditorActions({
  filePatterns: ["*.md"],
  selectionRanges: ({ text }) => [
    ...matchRanges({
      text,
      pattern: SENTENCE
    }),
    ...matchRanges({
      text,
      pattern: PARAGRAPH
    })
  ],
  statements: ({ text }) =>
    matchRanges({
      text,
      pattern: LIST_ITEM
    }),
  // A pasted URL becomes a Markdown link
  paste: ({ pasted, start, offset }) =>
    /^https?:\/\/\S+$/u.test(pasted)
      ? [
          {
            start,
            end: offset,
            text: `[](${pasted})`
          }
        ]
      : []
});
