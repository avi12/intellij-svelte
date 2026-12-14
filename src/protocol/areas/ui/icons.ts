import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { decodableRaster } from "#src/native-addon/raster.js";
import {
  colorSchema,
  dataUriImageSchema,
  glyphImageSchema,
  renderedImageSchema,
  textImageSchema
} from "#src/protocol/areas/language/document/image.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Icons and pictures: the app asks the host to draw an icon it names, or to decode a picture Node cannot. */
export const IconsMessageType = {
  READ_ICON: "readIcon",
  READ_IMAGE: "readImage"
} as const;

const MAX_SIZE = 512;
const DEFAULT_SIZE = 16;
const sizeSchema = z.number().int().positive().max(MAX_SIZE).default(DEFAULT_SIZE);

/** What names an icon: the IDE's own by name, or a file by its absolute path. */
const iconRequestSchema = z.object({
  name: z.string().min(1).optional(),
  path: z.string().min(1).optional(),
  size: sizeSchema
});

/**
 * A picture to fit into a box of `width` by `height` logical pixels, its proportions kept: SVG source, the bytes of a
 * raster picture in base64 or as a data URI, a glyph or a text; on a `background` colour when one is given.
 */
export const imageRequestSchema = z.object({
  source: z.union([
    z.object({ svg: z.string().min(1) }).strict(),
    z.object({ png: z.base64().min(1) }).strict(),
    z
      .object({ data: z.base64().min(1) })
      .strict()
      .transform(({ data }) => ({ png: decodableRaster(data) })),
    dataUriImageSchema,
    glyphImageSchema,
    textImageSchema
  ]),
  width: sizeSchema,
  height: sizeSchema,
  background: colorSchema.optional()
});

/** The picture as the host draws it, and the logical size it has there. */
const pictureSchema = z.object({
  image: renderedImageSchema,
  width: z.number().positive(),
  height: z.number().positive()
});

/** What each message of this area carries and what answering it returns. */
export interface IconsProtocolMap {
  [IconsMessageType.READ_ICON]: ProtocolWithReturn<
    z.input<typeof iconRequestSchema>,
    z.infer<typeof renderedImageSchema> | null
  >;
  [IconsMessageType.READ_IMAGE]: ProtocolWithReturn<
    z.input<typeof imageRequestSchema>,
    z.infer<typeof pictureSchema> | null
  >;
}

export const ICONS_SCHEMAS = {
  [IconsMessageType.READ_ICON]: {
    data: iconRequestSchema,
    returns: renderedImageSchema.nullable()
  },
  [IconsMessageType.READ_IMAGE]: {
    data: imageRequestSchema,
    returns: pictureSchema.nullable()
  }
} as const satisfies Record<keyof IconsProtocolMap, MessageSchemas>;
