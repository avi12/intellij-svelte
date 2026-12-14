import { setTimeout as sleep } from "node:timers/promises";

import { defineInlineCompletion } from "intellij-svelte/entrypoints";

const KEYSTROKE_DELAY_MS = 30;

const ENDINGS: Readonly<Record<string, string>> = {
  TO: "DO: ",
  NO: "TE: "
};

export default defineInlineCompletion({
  filePatterns: ["*.md"],
  async *run({ text, offset }, signal) {
    const ending = ENDINGS[text.slice(Math.max(0, offset - 2), offset)];
    if (ending === undefined) {
      return;
    }

    // Piece by piece, as a model would send it
    for (const character of ending) {
      await sleep(KEYSTROKE_DELAY_MS, undefined, { signal });
      yield character;
    }
  }
});
