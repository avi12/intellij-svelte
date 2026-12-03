// Language features: the helpers a provider computes offsets with, and the
// features the generated entry attaches for the providers a plugin has.

export { completionFeature } from "#src/app/features/language/completion.js";
export { diagnosticsFeature } from "#src/app/features/language/diagnostics.js";
export { intentionsFeature } from "#src/app/features/language/intentions.js";
export { hoverFeature } from "#src/app/features/language/hover.js";
export { inlaysFeature } from "#src/app/features/language/inlays.js";
export { referencesFeature } from "#src/app/features/language/references.js";

export { matchRanges, offsetAt, positionAt, wordAt } from "./text.ts";
export type { DocumentPosition, LanguageDocument } from "#src/protocol/areas/language/language-document.js";
