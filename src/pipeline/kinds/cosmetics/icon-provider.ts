import { z } from "zod";

import { filePatternsSchema, runSchema } from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise, PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";
import type { IconFile } from "#src/protocol/areas/language/document/file-icons.js";
import type { IconSource } from "#src/protocol/areas/language/document/language-document.js";

type IconRun = (file: IconFile) => MaybePromise<IconSource | null | undefined>;

export const iconProviderSchema = z.strictObject({
  filePatterns: filePatternsSchema,
  run: runSchema<IconRun>()
});

/** The options of a computed icon provider as an entrypoint writes them. */
export type IconProviderOptions = z.input<typeof iconProviderSchema>;

/** A computed icon provider as the host asks it. */
export type PlannedIconProvider = PlannedProvider;

/** The key of `intellij-svelte.properties` the host reads the computed icon providers from. */
export const ICON_PROVIDERS_PROPERTY = "icons";
