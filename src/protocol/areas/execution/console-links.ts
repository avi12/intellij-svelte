import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { clickSchema } from "#src/protocol/areas/language/code-vision.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * Console links: the host sends `consoleLinks` for a line a console printed, and `consoleLinkClick` when the user
 * clicks a link that has an `onClick`.
 */
export const ConsoleLinksMessageType = {
  CONSOLE_LINKS: "consoleLinks",
  CONSOLE_LINK_CLICK: "consoleLinkClick"
} as const;

const consoleLinkSchema = z.object({
  /** Where the link starts and ends within the line. */
  start: nonNegativeSchema,
  end: nonNegativeSchema,
  /** The web page a click opens. */
  url: z.url().optional(),
  /** The file a click opens: absolute, or relative to the project. */
  path: z.string().min(1).optional(),
  /** The line and column of `path`, from zero. */
  line: nonNegativeSchema.optional(),
  column: nonNegativeSchema.optional(),
  clickId: z.string().optional()
});

/** Every link a provider finds in a line. */
export const consoleLinksSchema = z.array(consoleLinkSchema);

const consoleLineSchema = z.object({
  provider: z.string().min(1),
  /** One printed line, without its line break. */
  text: z.string()
});

/** What each message of this area carries and what answering it returns. */
export interface ConsoleLinksProtocolMap {
  [ConsoleLinksMessageType.CONSOLE_LINKS]: ProtocolWithReturn<
    z.infer<typeof consoleLineSchema>,
    z.infer<typeof consoleLinksSchema>
  >;
  [ConsoleLinksMessageType.CONSOLE_LINK_CLICK]: ProtocolWithReturn<z.infer<typeof clickSchema>, void>;
}

export const CONSOLE_LINKS_SCHEMAS = {
  [ConsoleLinksMessageType.CONSOLE_LINKS]: {
    data: consoleLineSchema,
    returns: consoleLinksSchema
  },
  [ConsoleLinksMessageType.CONSOLE_LINK_CLICK]: {
    data: clickSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof ConsoleLinksProtocolMap, MessageSchemas>;
