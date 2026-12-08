import { defineInlineCompletion } from "intellij-svelte/entrypoints";

import { entriesOf } from "./shared/dotenv.ts";
import { ENV_FILE_PATTERNS } from "./shared/env-files.ts";
import { readExampleBeside } from "./shared/example-file.ts";

// Type `PORT=` and the example's value appears in grey: Tab takes it
export const inlineCompletion = defineInlineCompletion({
  filePatterns: ENV_FILE_PATTERNS,
  async run({ path, text, offset }) {
    const line = text.slice(text.lastIndexOf("\n", offset - 1) + 1, offset);
    const key = /^(?<key>\w+)=$/u.exec(line)?.groups?.["key"];
    if (key === undefined) {
      return null;
    }

    const example = await readExampleBeside(path);
    return entriesOf(example ?? "").find(entry => entry.key === key)?.value || null;
  }
});
