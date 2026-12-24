import path from "node:path";

import { ENTRY } from "#scripts/javascript-support/paths/project.ts";
import { createEntryLoader } from "#src/pipeline/load/entry-loader.js";

// Runs a project's entry with what a build reads the entrypoints with. Argument: the project folder.
const [root = ""] = process.argv.slice(2);
const loader = await createEntryLoader({ root });
await loader.load(path.join(root, ENTRY));
