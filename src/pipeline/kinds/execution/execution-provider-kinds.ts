import { bindKind } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKind } from "#src/pipeline/kinds/definition.js";

import { beforeRunKind } from "./before-run.ts";
import { consoleLinksKind } from "./console-links.ts";

/** The kinds of running whose entrypoints are providers `dev` swaps, though they cover no files. */
export const EXECUTION_PROVIDER_KINDS: readonly EntrypointKind[] = [
  bindKind(consoleLinksKind),
  bindKind(beforeRunKind)
];
