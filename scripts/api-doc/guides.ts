import { readdirSync } from "node:fs";

const GUIDE_FOLDER = "docs/guide";

/**
 * The guides the README links, as paths from the repository root: the documents the tests read beside `README.md`.
 *
 * @example
 * const files = ["README.md", ...guideFiles()];
 */
export function guideFiles() {
  return readdirSync(GUIDE_FOLDER)
    .filter(file => file.endsWith(".md"))
    .map(file => `${GUIDE_FOLDER}/${file}`);
}
