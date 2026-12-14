import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Provider refresh: the app asks the host to ask the language providers again. */
export const ProvidersMessageType = {
  REFRESH_PROVIDERS: "refreshProviders"
} as const;

/** The language-feature kinds a refresh may name: the ones the host asks about a document. */
export const ProviderKind = {
  DIAGNOSTICS: "diagnostics",
  HIGHLIGHTING: "highlighting",
  INLAYS: "inlays",
  PREVIEWS: "previews",
  COMPLETION: "completion",
  HOVER: "hover",
  REFERENCES: "references",
  FOLDING: "folding",
  MARKERS: "markers",
  GUTTER_TEXT: "gutterText",
  BANNER: "banner",
  STRUCTURE: "structure",
  COLORS: "colors",
  SYMBOLS: "symbols",
  SEARCH: "search",
  COLUMN: "column",
  TREE: "tree",
  VCS: "vcs",
  ICONS: "icons",
  CODE_VISION: "codeVision",
  CONSOLE_LINKS: "consoleLinks",
  SPELLING: "spelling",
  TESTS: "tests",
  RUN_ANYTHING: "runAnything",
  SERVICES: "services"
} as const;

/** One of `ProviderKind`'s values. */
export type ProviderKind = (typeof ProviderKind)[keyof typeof ProviderKind];

/**
 * Which kind to ask again; left out, all of them. With a `provider`, only that provider of the kind is asked again (the
 * others keep their answers), and a documentation popup that is open stays as it is until the next hover.
 */
const refreshProvidersSchema = z.object({
  kind: z.enum(ProviderKind).optional(),
  provider: z.string().min(1).optional()
});

/** The payload of a refresh. */
export type RefreshProviders = z.infer<typeof refreshProvidersSchema>;

/** What each message of this area carries and what answering it returns. */
export interface ProvidersProtocolMap {
  [ProvidersMessageType.REFRESH_PROVIDERS]: ProtocolWithReturn<RefreshProviders, void>;
}

export const PROVIDERS_SCHEMAS = {
  [ProvidersMessageType.REFRESH_PROVIDERS]: {
    data: refreshProvidersSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof ProvidersProtocolMap, MessageSchemas>;
