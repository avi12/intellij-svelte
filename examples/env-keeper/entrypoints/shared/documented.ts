import path from "node:path";

import { allIndexKeys, IndexUnavailableError, queryIndex, readProjectInfo } from "intellij-svelte/ide";

import { entriesOf, EXAMPLE_FILE } from "./dotenv.ts";
import { readExampleBeside } from "./example-file.ts";

const INDEX = "env-keys";
// Completion and hover answer while the user looks, so they never wait for an index
const RIGHT_NOW = { timeoutMs: 0 };

/** What the index answered, or null when the project has none, which may last for as long as it is open. */
async function orNoIndex<Found>(query: Promise<Found>) {
  try {
    return await query;
  } catch (error) {
    if (error instanceof IndexUnavailableError) {
      return null;
    }

    throw error;
  }
}

/** Without an index only the .env.example in the project folder is looked at, not those further down. */
async function rootExample() {
  const { basePath } = await readProjectInfo();
  return basePath === null ? null : path.join(basePath, EXAMPLE_FILE);
}

async function entriesIn(example: string | null | undefined) {
  const text = example ? await readExampleBeside(example) : null;
  return entriesOf(text ?? "");
}

/** The names the project's .env.example files document. */
export async function documentedKeys() {
  const keys = await orNoIndex(allIndexKeys(INDEX, RIGHT_NOW));
  return keys ?? (await entriesIn(await rootExample())).map(({ key }) => key);
}

/** The .env.example that documents `key` and the value it gives, or null when none was found. */
export async function documentationOf(key: string) {
  const uses = await orNoIndex(queryIndex(INDEX, key, RIGHT_NOW));
  const example = uses ? uses[0]?.path : await rootExample();
  const entry = (await entriesIn(example)).find(candidate => candidate.key === key);
  return example && entry
    ? {
        example,
        value: entry.value
      }
    : null;
}
