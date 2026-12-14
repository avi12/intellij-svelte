import path from "node:path";

import { defineUriHandler } from "intellij-svelte/entrypoints";
import { openFile, readProjectInfo } from "intellij-svelte/ide";

// jetbrains://webstorm/com.avi12.envkeeper/open?file=.env.local opens that env file of the project, from a README
// link or a terminal
export const uriHandler = defineUriHandler({
  async run(url) {
    const file = url.searchParams.get("file") ?? ".env";
    const { basePath } = await readProjectInfo();
    if (basePath === null || path.isAbsolute(file) || file.split(/[/\\]/u).includes("..")) {
      throw new Error(`Env Keeper opens files of the project only, not ${file}`);
    }

    await openFile({ path: path.join(basePath, file) });
  }
});
