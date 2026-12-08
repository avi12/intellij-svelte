import { readFile } from "node:fs/promises";

import { defineTreeDecorator } from "intellij-svelte/entrypoints";

import { missingFrom } from "./shared/dotenv.ts";
import { ENV_FILE_PATTERNS } from "./shared/env-files.ts";
import { readExampleBeside } from "./shared/example-file.ts";

// The project view says how far each .env file has drifted
export const tree = defineTreeDecorator({
  filePatterns: ENV_FILE_PATTERNS,
  async run({ path }) {
    const missing = missingFrom({
      text: await readFile(path, "utf8"),
      example: (await readExampleBeside(path)) ?? ""
    });
    return missing.length === 0
      ? null
      : {
          badge: `${missing.length} missing`,
          color: "#d9822b",
          tooltip: missing.map(({ key }) => key).join(", ")
        };
  }
});
