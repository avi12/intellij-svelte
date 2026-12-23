import path from "node:path";

import { defineHover } from "intellij-svelte/entrypoints";

import { documentationOf } from "./shared/documented.ts";
import { envAccessAt } from "./shared/dotenv.ts";
import { CODE_FILE_PATTERNS } from "./shared/env-files.ts";

const ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;"
};

function escaped(text: string) {
  return text.replace(/[&<>]/gu, character => ESCAPES[character] ?? character);
}

async function describe(key: string) {
  const documentation = await documentationOf(key);
  if (!documentation) {
    return `<p>No .env.example was found that has <b>${key}</b></p>`;
  }

  const folder = path.basename(path.dirname(documentation.example));
  return `<p><b>${key}</b> = <code>${escaped(documentation.value)}</code></p><p>${escaped(folder)}/.env.example</p>`;
}

// Point at process.env.NAME to read where it is documented, and its example value
export default defineHover({
  filePatterns: CODE_FILE_PATTERNS,
  async run({ text, offset }) {
    const access = envAccessAt({
      text,
      offset
    });
    return access
      ? {
          start: access.start,
          end: access.end,
          html: await describe(access.key)
        }
      : null;
  }
});
