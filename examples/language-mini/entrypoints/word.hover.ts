import { defineHover } from "intellij-svelte/entrypoints";
import { wordAt } from "intellij-svelte/language";

const MINIMUM_LENGTH = 4;

export const hover = defineHover({
  filePatterns: ["*.md"],
  run({ text, offset }) {
    const word = wordAt({
      text,
      offset
    });
    if (!word || word.text.length < MINIMUM_LENGTH) {
      return null;
    }

    const count = text.split(word.text).length - 1;
    return {
      start: word.start,
      end: word.end,
      html: `<p><b>${word.text}</b></p><p>${word.text.length} letters, written ${count} times in this note</p>`
    };
  }
});
