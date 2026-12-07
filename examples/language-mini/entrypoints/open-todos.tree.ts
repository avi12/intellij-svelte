import { readFile } from "node:fs/promises";

import { defineTreeDecorator } from "intellij-svelte/entrypoints";

// Each Markdown file of the project view says how many todos it holds
export const tree = defineTreeDecorator({
  filePatterns: ["*.md"],
  async run({ path }) {
    const count = (await readFile(path, "utf8")).match(/\bTODO\b/gu)?.length ?? 0;
    return count === 0
      ? null
      : {
          badge: `${count} todo`,
          color: "#8d6e63"
        };
  }
});
