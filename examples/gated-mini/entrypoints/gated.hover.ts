import { defineHover } from "intellij-svelte/entrypoints";
import { wordAt } from "intellij-svelte/language";

export const hover = defineHover({
  filePatterns: ["*.svelte"],
  run({ text, offset }) {
    const word = wordAt({
      text,
      offset
    });
    return word === null
      ? null
      : {
          start: word.start,
          end: word.end,
          html: `<p><b>${word.text}</b>: seen because this project depends on winui-svelte</p>`
        };
  }
});
