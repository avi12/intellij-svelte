import { readFile } from "node:fs/promises";
import path from "node:path";

import { defineHover } from "intellij-svelte/entrypoints";
import { queryIndex } from "intellij-svelte/ide";

import { entriesOf, envAccessAt } from "./shared/dotenv.ts";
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
  const [declaration] = await queryIndex("env-keys", key);
  if (!declaration) {
    return `<p><b>${key}</b> is not in any .env.example</p>`;
  }

  const entries = entriesOf(await readFile(declaration.path, "utf8"));
  const value = entries.find(entry => entry.key === key)?.value ?? "";
  const folder = path.basename(path.dirname(declaration.path));
  return `<p><b>${key}</b> = <code>${escaped(value)}</code></p><p>${escaped(folder)}/.env.example</p>`;
}

// Point at process.env.NAME to read where it is documented, and its example value
export const hover = defineHover({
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
