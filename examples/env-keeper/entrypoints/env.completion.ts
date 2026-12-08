import { defineCompletion } from "intellij-svelte/entrypoints";
import { allIndexKeys } from "intellij-svelte/ide";

import { envAccessAt } from "./shared/dotenv.ts";
import { CODE_FILE_PATTERNS } from "./shared/env-files.ts";

// After `process.env.`, the variables of the project's .env.example files
export const completion = defineCompletion({
  filePatterns: CODE_FILE_PATTERNS,
  triggerCharacters: ["."],
  async run({ text, offset }) {
    const access = envAccessAt({
      text,
      offset
    });
    if (!access) {
      return [];
    }

    const keys = await allIndexKeys("env-keys");
    return keys.map(key => ({
      label: key,
      detail: ".env.example",
      priority: 100
    }));
  }
});
