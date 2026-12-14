import { readFile } from "node:fs/promises";

import { defineFileDecorations } from "intellij-svelte/entrypoints";

// Each Markdown file of the project view says how many todos it holds
export default defineFileDecorations({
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
