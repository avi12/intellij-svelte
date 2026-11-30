import { defineReferences } from "intellij-svelte/entrypoints";
import { matchRanges } from "intellij-svelte/language";

const WIKI_LINK = /\[\[(?<name>[\w-]+)\]\]/u;
const BRACKETS = 2;

export const references = defineReferences({
  filePatterns: ["*.md"],
  run({ text, path }) {
    const folder = path.slice(0, path.lastIndexOf("/") + 1);
    return matchRanges({
      text,
      pattern: WIKI_LINK
    }).map(({ start, end, captures: [name = ""] }) => ({
      start: start + BRACKETS,
      end: end - BRACKETS,
      target: {
        path: `${folder}${name}.md`
      }
    }));
  }
});
