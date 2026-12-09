import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";
import { PictureInPictureEventType } from "#src/web-apis/picture-in-picture/enums.js";

/** The messages of documentPictureInPicture; the host sends `pictureInPictureEvent`. */
export const PictureInPictureMessageType = {
  OPEN_PICTURE_IN_PICTURE: "openPictureInPicture",
  CLOSE_PICTURE_IN_PICTURE: "closePictureInPicture",
  POST_PICTURE_IN_PICTURE_MESSAGE: "postPictureInPictureMessage",
  PICTURE_IN_PICTURE_EVENT: "pictureInPictureEvent"
} as const;

const openSchema = z.object({
  url: z.string().min(1),
  allow: z.array(z.string()),
  width: nonNegativeSchema,
  height: nonNegativeSchema,
  title: z.string()
});
const openedSchema = z.object({ failure: z.string().nullable() });
const messageSchema = z.object({ message: z.json() });
const eventSchema = z.object({
  type: z.enum(PictureInPictureEventType),
  message: z.json(),
  width: nonNegativeSchema,
  height: nonNegativeSchema
});

/** What each message of this area carries and what answering it returns. */
export interface PictureInPictureProtocolMap {
  [PictureInPictureMessageType.OPEN_PICTURE_IN_PICTURE]: ProtocolWithReturn<
    z.infer<typeof openSchema>,
    z.infer<typeof openedSchema>
  >;
  [PictureInPictureMessageType.CLOSE_PICTURE_IN_PICTURE]: ProtocolWithReturn<void, void>;
  [PictureInPictureMessageType.POST_PICTURE_IN_PICTURE_MESSAGE]: ProtocolWithReturn<
    z.infer<typeof messageSchema>,
    void
  >;
  [PictureInPictureMessageType.PICTURE_IN_PICTURE_EVENT]: ProtocolWithReturn<z.infer<typeof eventSchema>, void>;
}

export const PICTURE_IN_PICTURE_SCHEMAS = {
  [PictureInPictureMessageType.OPEN_PICTURE_IN_PICTURE]: {
    data: openSchema,
    returns: openedSchema
  },
  [PictureInPictureMessageType.CLOSE_PICTURE_IN_PICTURE]: {
    data: nothingSchema,
    returns: nothingSchema
  },
  [PictureInPictureMessageType.POST_PICTURE_IN_PICTURE_MESSAGE]: {
    data: messageSchema,
    returns: nothingSchema
  },
  [PictureInPictureMessageType.PICTURE_IN_PICTURE_EVENT]: {
    data: eventSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof PictureInPictureProtocolMap, MessageSchemas>;
