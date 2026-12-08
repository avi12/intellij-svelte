import { defineDiagnostics } from "intellij-svelte/entrypoints";

import { leftoversIn } from "./shared/rules.ts";
import { SOURCE_FILE_PATTERNS } from "./shared/source-files.ts";

// Shows what the commit would be stopped for, while the code is still open
export const diagnostics = defineDiagnostics({
  filePatterns: SOURCE_FILE_PATTERNS,
  displayName: "Debugging code left in",
  description: "Reports debugger statements and focused tests",
  run({ text }) {
    return leftoversIn(text).map(({ start, end, label, removeEnd }) => ({
      start,
      end,
      message: `Remove "${label}" before committing`,
      fixes: [
        {
          title: `Remove ${label}`,
          edits: [
            {
              start,
              end: removeEnd,
              text: ""
            }
          ]
        }
      ]
    }));
  }
});
