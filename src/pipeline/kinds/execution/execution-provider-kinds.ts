import { bindKind } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKind } from "#src/pipeline/kinds/definition.js";

import { beforeRunKind } from "./before-run.ts";
import { consoleLinksKind } from "./console-links.ts";
import { testFilesKind } from "./tests/test-files.ts";
import { runAnythingKind } from "./tools/run-anything.ts";
import { servicesKind } from "./tools/services.ts";

/** The kinds of running and testing whose entrypoints are providers `dev` swaps. */
export const EXECUTION_PROVIDER_KINDS: readonly EntrypointKind[] = [
  bindKind(consoleLinksKind),
  bindKind(beforeRunKind),
  bindKind(testFilesKind),
  bindKind(runAnythingKind),
  bindKind(servicesKind)
];
