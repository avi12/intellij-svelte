import { BannerStatus, defineBanner } from "intellij-svelte/entrypoints";
import { applyEdits } from "intellij-svelte/ide";
import { matchRanges } from "intellij-svelte/language";

const TODO = /\bTODO\b/u;

export const banner = defineBanner({
  filePatterns: ["*.md"],
  run({ text, path, version }) {
    const todos = matchRanges({
      text,
      pattern: TODO
    });
    if (todos.length === 0) {
      return null;
    }

    return {
      message: `${todos.length} still to do in this note`,
      status: BannerStatus.WARNING,
      isDismissible: true,
      actions: [
        {
          title: "Mark all as done",
          onClick: () =>
            applyEdits({
              path,
              version,
              edits: todos.map(({ start, end }) => ({
                start,
                end,
                text: "DONE"
              }))
            })
        }
      ]
    };
  }
});
