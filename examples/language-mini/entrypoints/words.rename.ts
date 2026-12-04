import { defineRename } from "intellij-svelte/entrypoints";
import { matchRanges } from "intellij-svelte/language";

const NAME = /^[\p{L}\p{N}_-]+$/u;

/** Renames a word everywhere in the note it is in. */
export const rename = defineRename({
  filePatterns: ["*.md"],
  run({ text, name, newName }) {
    if (!NAME.test(newName)) {
      return { error: "A word is letters, digits, _ and -" };
    }

    return matchRanges({
      text,
      pattern: new RegExp(String.raw`(?<![\p{L}\p{N}_-])${RegExp.escape(name)}(?![\p{L}\p{N}_-])`, "u")
    }).map(({ start, end }) => ({
      start,
      end,
      text: newName
    }));
  }
});
