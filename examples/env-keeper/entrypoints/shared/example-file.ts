import { readFile } from "node:fs/promises";
import path from "node:path";

import { EXAMPLE_FILE } from "./dotenv.ts";

/** The text of the .env.example beside a .env file, or null when there is none. */
export async function readExampleBeside(envPath: string) {
  try {
    return await readFile(path.join(path.dirname(envPath), EXAMPLE_FILE), "utf8");
  } catch {
    return null;
  }
}
