import { bindKind } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKind } from "#src/pipeline/kinds/definition.js";
import { colorsKind } from "#src/pipeline/kinds/language/insight/colors.js";

import { searchKind } from "./search.ts";
import { structureKind } from "./structure.ts";
import { symbolsKind } from "./symbols.ts";

/**
 * The kinds that help a user find their way, which `KINDS` lists together: the outline and breadcrumbs, the
 * color swatches, Go to, and Search Everywhere.
 */
export const NAVIGATION_KINDS: readonly EntrypointKind[] = [
  bindKind(structureKind),
  bindKind(colorsKind),
  bindKind(symbolsKind),
  bindKind(searchKind)
];
