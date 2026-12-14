import { defineReferences } from "intellij-svelte/entrypoints";
import { ReferenceRole } from "intellij-svelte/enums";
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
    }).flatMap(({ start, end, captures: [name = ""] }) => {
      const range = {
        start: start + BRACKETS,
        end: end - BRACKETS
      };
      // Ctrl+click opens the note, grouped as a wiki link in Find Usages; Go to Super Method opens the folder's index
      return [
        {
          ...range,
          target: {
            path: `${folder}${name}.md`
          },
          usageType: "Wiki link"
        },
        {
          ...range,
          target: {
            path: `${folder}index.md`
          },
          role: ReferenceRole.SUPER
        }
      ];
    });
  }
});
