import { bindKind } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKind } from "#src/pipeline/kinds/definition.js";
import { bannerKind } from "#src/pipeline/kinds/editor/banner.js";
import { foldingKind } from "#src/pipeline/kinds/editor/folding.js";
import { markersKind } from "#src/pipeline/kinds/editor/line-markers.js";

import { completionKind } from "./completion.ts";
import { diagnosticsKind } from "./diagnostics.ts";
import { hoverKind } from "./hover.ts";
import { inlaysKind } from "./inlays.ts";
import { inlineCompletionKind } from "./inline-completion.ts";
import { codeVisionKind } from "./insight/code-vision.ts";
import { signatureHelpKind } from "./insight/signature-help.ts";
import { intentionsKind } from "./intentions.ts";
import { referencesKind } from "./references.ts";

/** The language-feature kinds, which `KINDS` lists together: each is a provider over the text of the files it covers. */
export const LANGUAGE_KINDS: readonly EntrypointKind[] = [
  bindKind(diagnosticsKind),
  bindKind(inlaysKind),
  bindKind(completionKind),
  bindKind(inlineCompletionKind),
  bindKind(hoverKind),
  bindKind(referencesKind),
  bindKind(intentionsKind),
  bindKind(signatureHelpKind),
  bindKind(codeVisionKind),
  bindKind(foldingKind),
  bindKind(markersKind),
  bindKind(bannerKind)
];
