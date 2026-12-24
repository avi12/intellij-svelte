import { loadConfig } from "#src/pipeline/project-config.js";

// Reads a project's config, which imports its sources. Argument: the project folder.
const [root = ""] = process.argv.slice(2);
await loadConfig(root);
