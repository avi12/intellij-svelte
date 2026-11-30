import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { commitSchema } from "#src/protocol/names/ops.js";
import type { Commit } from "#src/protocol/names/ops.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Drawing: the app sends `commit` and `focusElement`; the host sends `event`, `surfaceOpened` and `surfaceClosed`. */
export const RenderingMessageType = {
  COMMIT: "commit",
  EVENT: "event",
  SURFACE_OPENED: "surfaceOpened",
  SURFACE_CLOSED: "surfaceClosed",
  FOCUS_ELEMENT: "focusElement"
} as const;

/** A native component raised an event the app listens to. */
const hostEventSchema = z.object({
  id: nonNegativeSchema,
  name: z.string().min(1),
  payload: z.json()
});

/** A surface (a tool window, a dialog) the host wants content for, or no longer shows. */
export const surfaceSchema = z.object({ surface: z.string().min(1) });

const focusElementSchema = z.object({ id: nonNegativeSchema });

/** The payload of a component event: the element, the event name and what the component reported. */
type HostEvent = z.infer<typeof hostEventSchema>;
/** The payload naming one surface, by its id. */
type Surface = z.infer<typeof surfaceSchema>;
type FocusElement = z.infer<typeof focusElementSchema>;

/** What each message of this area carries and what answering it returns. */
export interface RenderingProtocolMap {
  [RenderingMessageType.COMMIT]: ProtocolWithReturn<Commit, void>;
  [RenderingMessageType.EVENT]: ProtocolWithReturn<HostEvent, void>;
  [RenderingMessageType.SURFACE_OPENED]: ProtocolWithReturn<Surface, void>;
  [RenderingMessageType.SURFACE_CLOSED]: ProtocolWithReturn<Surface, void>;
  [RenderingMessageType.FOCUS_ELEMENT]: ProtocolWithReturn<FocusElement, void>;
}

export const RENDERING_SCHEMAS = {
  [RenderingMessageType.COMMIT]: {
    data: commitSchema,
    returns: nothingSchema
  },
  [RenderingMessageType.EVENT]: {
    data: hostEventSchema,
    returns: nothingSchema
  },
  [RenderingMessageType.SURFACE_OPENED]: {
    data: surfaceSchema,
    returns: nothingSchema
  },
  [RenderingMessageType.SURFACE_CLOSED]: {
    data: surfaceSchema,
    returns: nothingSchema
  },
  [RenderingMessageType.FOCUS_ELEMENT]: {
    data: focusElementSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof RenderingProtocolMap, MessageSchemas>;
