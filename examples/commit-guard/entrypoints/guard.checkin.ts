import { readFile } from "node:fs/promises";
import path from "node:path";

import { defineCheckinHandler } from "intellij-svelte/entrypoints";

import { leftoversIn, messageProblem } from "./shared/rules.ts";
import { settings } from "./shared/settings.ts";
import { SOURCE_FILE } from "./shared/source-files.ts";

async function filesWithLeftovers(files: readonly string[]) {
  const sources = files.filter(file => SOURCE_FILE.test(file));
  const found = await Promise.all(
    sources.map(async file => {
      // A deleted file is in the commit but no longer on disk
      const text = await readFile(file, "utf8").catch(() => "");
      return leftoversIn(text).length > 0 ? [path.basename(file)] : [];
    })
  );
  return found.flat();
}

// The Commit button asks this first; a returned text is shown, and the commit waits
export const checkin = defineCheckinHandler({
  // The commit dialog starts from the changelist's name and the files it touches
  commitMessage: ({ changeList, files }) =>
    files.length === 0 ? undefined : `${changeList}: ${files.map(file => path.basename(file)).join(", ")}`,
  async beforeCheckin({ message, files }) {
    const { isCheckingMessage, isCheckingLeftovers } = settings.get();
    const problem = isCheckingMessage ? messageProblem(message) : null;
    if (problem !== null) {
      return problem;
    }

    const names = isCheckingLeftovers ? await filesWithLeftovers(files) : [];
    return names.length === 0 ? null : `Debugging code is left in ${names.join(", ")}`;
  }
});
