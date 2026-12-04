import type { PluginFeature } from "#src/app/feature.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

/** The document every request is about. */
export const DOCUMENT = {
  path: "/notes/a.md",
  languageId: "markdown",
  text: "say hello",
  version: 3
};
/** The name the tests register their provider under. */
export const PROVIDER = "notes";

/** A fake IDE running just these features. */
export function startFakeHost(features: readonly PluginFeature[]) {
  return createFakeIde({ features });
}
