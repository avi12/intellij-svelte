import { defineDiagnostics } from "intellij-svelte/entrypoints";
import { matchRanges } from "intellij-svelte/language";

const TODO_LINE = /^.*\b(?<word>TODO)\b.*$/mu;
const WORD = "TODO";

export const diagnostics = defineDiagnostics({
  filePatterns: ["*.md"],
  displayName: "A todo is left",
  description: "Reports the lines of a note that still say TODO",
  run({ text }) {
    return matchRanges({
      text,
      pattern: TODO_LINE
    }).map(({ start, end, text: line }) => {
      const word = start + line.indexOf(WORD);
      const lineBreak = text.startsWith("\n", end) ? 1 : 0;
      return {
        start: word,
        end: word + WORD.length,
        message: "This line is still to do",
        fixes: [
          {
            title: "Mark as done",
            edits: [
              {
                start: word,
                end: word + WORD.length,
                text: "DONE"
              }
            ]
          },
          {
            title: "Remove the line",
            edits: [
              {
                start,
                end: end + lineBreak,
                text: ""
              }
            ]
          }
        ]
      };
    });
  }
});
