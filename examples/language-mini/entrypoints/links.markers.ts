import { defineMarkers } from "intellij-svelte/entrypoints";
import { matchRanges } from "intellij-svelte/language";

const WIKI_LINK = /\[\[(?<name>[\w-]+)\]\]/u;

export const markers = defineMarkers({
  filePatterns: ["*.md"],
  run({ text, path }) {
    const folder = path.slice(0, path.lastIndexOf("/") + 1);
    return matchRanges({
      text,
      pattern: WIKI_LINK
    }).map(({ start, captures: [name = ""] }) => ({
      offset: start,
      tooltip: `Open the note "${name}"`,
      target: {
        path: `${folder}${name}.md`
      }
    }));
  }
});
