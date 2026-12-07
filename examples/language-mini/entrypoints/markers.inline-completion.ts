import { setTimeout as sleep } from "node:timers/promises";

import { defineInlineCompletion } from "intellij-svelte/entrypoints";

const ENDINGS: Readonly<Record<string, string>> = {
  TO: "DO: ",
  NO: "TE: "
};

export const inlineCompletion = defineInlineCompletion({
  filePatterns: ["*.md"],
  async *run({ text, offset }, signal) {
    const ending = ENDINGS[text.slice(Math.max(0, offset - 2), offset)];
    if (ending === undefined) {
      return;
    }

    // Piece by piece, as a model would send it
    for (const character of ending) {
      await sleep(30, undefined, { signal });
      yield character;
    }
  }
});
