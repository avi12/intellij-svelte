import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Components shown between the lines of an editor: the app sends both, and fills the surface with ordinary commits. */
export const EmbedsMessageType = {
  EMBED_SURFACE: "embedSurface",
  DISPOSE_EMBED: "disposeEmbed",
  MOVE_EMBED: "moveEmbed"
} as const;

const EMBED_SURFACE_PREFIX = "embed:";

/** The surface id of the embed with this number; no tool window is named like it. */
export function embedSurfaceId(index: number) {
  return `${EMBED_SURFACE_PREFIX}${index}`;
}

/** Whether a surface is an embed's: one lives no longer than the run of the plugin that mounted it. */
export function isEmbedSurface(surface: string) {
  return surface.startsWith(EMBED_SURFACE_PREFIX);
}

/** A surface to show as a block under a line (counted from zero) of the editor of a file. */
const embedSurfaceSchema = z.object({
  path: z.string().min(1),
  afterLine: nonNegativeSchema,
  surface: z.string().min(1),
  isSticky: z.boolean().optional(),
  isSelfScrolling: z.boolean().optional(),
  keepInViewFromLine: nonNegativeSchema.optional()
});

/** The name the host gave an embed. */
const embedSchema = z.object({ embedId: nonNegativeSchema });

/** Where a live embed goes: another line, and another file when `path` is given (the same file when left out). */
const moveEmbedSchema = z.object({
  embedId: nonNegativeSchema,
  path: z.string().min(1).optional(),
  afterLine: nonNegativeSchema,
  keepInViewFromLine: nonNegativeSchema.optional()
});

/** The payload placing a surface in an editor. */
type EmbedSurface = z.infer<typeof embedSurfaceSchema>;
/** The payload moving an embed. */
type MoveEmbed = z.infer<typeof moveEmbedSchema>;
/** The payload and the answer naming one embed. */
type Embed = z.infer<typeof embedSchema>;

/** What each message of this area carries and what answering it returns. */
export interface EmbedsProtocolMap {
  [EmbedsMessageType.EMBED_SURFACE]: ProtocolWithReturn<EmbedSurface, Embed>;
  [EmbedsMessageType.DISPOSE_EMBED]: ProtocolWithReturn<Embed, void>;
  [EmbedsMessageType.MOVE_EMBED]: ProtocolWithReturn<MoveEmbed, void>;
}

export const EMBEDS_SCHEMAS = {
  [EmbedsMessageType.EMBED_SURFACE]: {
    data: embedSurfaceSchema,
    returns: embedSchema
  },
  [EmbedsMessageType.DISPOSE_EMBED]: {
    data: embedSchema,
    returns: nothingSchema
  },
  [EmbedsMessageType.MOVE_EMBED]: {
    data: moveEmbedSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof EmbedsProtocolMap, MessageSchemas>;
