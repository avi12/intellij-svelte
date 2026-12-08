import { defineDiagnostics } from "intellij-svelte/entrypoints";

import { appendMissing, missingFrom } from "./shared/dotenv.ts";
import { ENV_FILE_PATTERNS } from "./shared/env-files.ts";
import { readExampleBeside } from "./shared/example-file.ts";

// Underlines the first line of a .env file that lacks documented variables, with Alt+Enter to add them
export const diagnostics = defineDiagnostics({
  filePatterns: ENV_FILE_PATTERNS,
  displayName: "Variables of .env.example are missing",
  description: "Reports a .env file that does not set every variable the .env.example beside it lists",
  async run({ path, text }) {
    const example = await readExampleBeside(path);
    const missing = missingFrom({
      text,
      example: example ?? ""
    });
    if (example === null || missing.length === 0) {
      return [];
    }

    const firstLineEnd = text.indexOf("\n");
    return [
      {
        start: 0,
        end: firstLineEnd === -1 ? text.length : firstLineEnd,
        message: `Missing ${missing.map(({ key }) => key).join(", ")}`,
        fixes: [
          {
            title: "Add the missing variables",
            edits: [
              appendMissing({
                text,
                example
              })
            ]
          }
        ]
      }
    ];
  }
});
