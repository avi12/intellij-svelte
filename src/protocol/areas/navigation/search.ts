import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { iconSchema } from "#src/protocol/areas/language/language-document.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Search Everywhere: the host sends `search` as the user types in the plugin's tab. */
export const SearchMessageType = {
  SEARCH: "search"
} as const;

const resultFields = {
  label: z.string().min(1),
  detail: z.string().optional(),
  icon: iconSchema.optional()
};

/** A result of a search: choosing it opens a file at `start`, or a URL in the browser. */
const searchResultSchema = z.union([
  z.strictObject({
    ...resultFields,
    path: z.string().min(1),
    start: nonNegativeSchema.default(0)
  }),
  z.strictObject({
    ...resultFields,
    url: z.url({ protocol: /^https?$/u })
  })
]);

/** What a search found, best first. */
export const searchResultsSchema = z.array(searchResultSchema);

/** A result of a search: choosing it opens a file at `start`, or a URL in the browser. */
export type SearchResult = z.input<typeof searchResultSchema>;

const searchRequestSchema = z.object({
  provider: z.string().min(1),
  query: z.string()
});

/** What each message of this area carries and what answering it returns. */
export interface SearchProtocolMap {
  [SearchMessageType.SEARCH]: ProtocolWithReturn<
    z.infer<typeof searchRequestSchema>,
    z.infer<typeof searchResultsSchema>
  >;
}

export const SEARCH_SCHEMAS = {
  [SearchMessageType.SEARCH]: {
    data: searchRequestSchema,
    returns: searchResultsSchema
  }
} as const satisfies Record<keyof SearchProtocolMap, MessageSchemas>;
