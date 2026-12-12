import { defineMarkers } from "intellij-svelte/entrypoints";
import { GutterAlignment } from "intellij-svelte/enums";
import { setStatusBarMessage } from "intellij-svelte/ide";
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
      label: `Link to the note ${name}`,
      alignment: GutterAlignment.RIGHT,
      target: {
        path: `${folder}${name}.md`
      },
      menu: [
        {
          title: "Show the link",
          onClick: () => setStatusBarMessage(`[[${name}]]`)
        }
      ]
    }));
  }
});
