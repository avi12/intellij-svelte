import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { iconSchema } from "#src/protocol/areas/language/document/language-document.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Go to: the host sends `workspaceSymbols` when Go to Class, Symbol or File needs a provider's names. */
export const WorkspaceSymbolsMessageType = {
  WORKSPACE_SYMBOLS: "workspaceSymbols"
} as const;

/** Which of the IDE's Go to lists a symbol is in. A class is in Go to Symbol too, as the IDE's own are. */
export const GoTo = {
  SYMBOL: "symbol",
  CLASS: "class",
  /** A file outside the project's content (the IDE lists the project's own files itself), under its file name. */
  FILE: "file"
} as const;

/** One of `GoTo`'s values. */
export type GoTo = (typeof GoTo)[keyof typeof GoTo];

/** One entry of Go to Class, Symbol or File: a name, and the place in a file it leads to. */
const workspaceSymbolSchema = z.object({
  name: z.string().min(1),
  path: z.string().min(1),
  start: nonNegativeSchema.default(0),
  /** What it is part of (a module, a section), shown beside the name. */
  container: z.string().optional(),
  icon: iconSchema.optional(),
  goTo: z.enum(GoTo).default(GoTo.SYMBOL)
});

/** Every symbol a provider knows; the IDE does the matching as the user types. */
export const workspaceSymbolsSchema = z.array(workspaceSymbolSchema);

/** One entry of Go to Class, Symbol or File: a name, and the place in a file it leads to. */
export type WorkspaceSymbol = z.input<typeof workspaceSymbolSchema>;

const workspaceSymbolsRequestSchema = z.object({ provider: z.string().min(1) });

/** What each message of this area carries and what answering it returns. */
export interface WorkspaceSymbolsProtocolMap {
  [WorkspaceSymbolsMessageType.WORKSPACE_SYMBOLS]: ProtocolWithReturn<
    z.infer<typeof workspaceSymbolsRequestSchema>,
    z.infer<typeof workspaceSymbolsSchema>
  >;
}

export const WORKSPACE_SYMBOLS_SCHEMAS = {
  [WorkspaceSymbolsMessageType.WORKSPACE_SYMBOLS]: {
    data: workspaceSymbolsRequestSchema,
    returns: workspaceSymbolsSchema
  }
} as const satisfies Record<keyof WorkspaceSymbolsProtocolMap, MessageSchemas>;
