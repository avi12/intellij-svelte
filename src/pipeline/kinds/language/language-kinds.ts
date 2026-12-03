import { bindKind } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKind } from "#src/pipeline/kinds/definition.js";

import { completionKind } from "./completion.ts";
import { diagnosticsKind } from "./diagnostics.ts";
import { hoverKind } from "./hover.ts";
import { inlaysKind } from "./inlays.ts";
import { intentionsKind } from "./intentions.ts";
import { referencesKind } from "./references.ts";

/** The language-feature kinds, which `KINDS` lists together: each is a provider over the text of the files it covers. */
export const LANGUAGE_KINDS: readonly EntrypointKind[] = [
  bindKind(diagnosticsKind),
  bindKind(inlaysKind),
  bindKind(completionKind),
  bindKind(hoverKind),
  bindKind(referencesKind),
  bindKind(intentionsKind)
];
