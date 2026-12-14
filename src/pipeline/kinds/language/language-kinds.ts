import { bindKind } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKind } from "#src/pipeline/kinds/definition.js";
import { bannerKind } from "#src/pipeline/kinds/editor/banner.js";
import { foldingKind } from "#src/pipeline/kinds/editor/folding.js";
import { gutterTextKind } from "#src/pipeline/kinds/editor/gutter-text.js";
import { markersKind } from "#src/pipeline/kinds/editor/line-markers.js";

import { completionKind } from "./completion/completion.ts";
import { inlineCompletionKind } from "./completion/inline-completion.ts";
import { intentionsKind } from "./completion/intentions.ts";
import { codeVisionKind } from "./insight/code-vision.ts";
import { diagnosticsKind } from "./insight/diagnostics.ts";
import { highlightingKind } from "./insight/highlighting.ts";
import { hoverKind } from "./insight/hover.ts";
import { inlaysKind } from "./insight/inlays.ts";
import { previewsKind } from "./insight/previews.ts";
import { referencesKind } from "./insight/references.ts";
import { signatureHelpKind } from "./insight/signature-help.ts";

/** The language-feature kinds, which `KINDS` lists together: each is a provider over the text of the files it covers. */
export const LANGUAGE_KINDS: readonly EntrypointKind[] = [
  bindKind(diagnosticsKind),
  bindKind(highlightingKind),
  bindKind(inlaysKind),
  bindKind(previewsKind),
  bindKind(completionKind),
  bindKind(inlineCompletionKind),
  bindKind(hoverKind),
  bindKind(referencesKind),
  bindKind(intentionsKind),
  bindKind(signatureHelpKind),
  bindKind(codeVisionKind),
  bindKind(foldingKind),
  bindKind(markersKind),
  bindKind(gutterTextKind),
  bindKind(bannerKind)
];
