import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";
import { DisplayCaptureSurfaceType, MediaDeviceKind } from "#src/web-apis/media/enums.js";

/** The messages of navigator.mediaDevices; the app sends them all. */
export const MediaMessageType = {
  LIST_MEDIA_DEVICES: "listMediaDevices",
  CHOOSE_MEDIA_SOURCE: "chooseMediaSource",
  CAPTURE_DISPLAY: "captureDisplay"
} as const;

/** What the user is asked to pick from. */
export const MediaSourceKind = {
  DISPLAY: "display",
  AUDIO_OUTPUT: "audiooutput"
} as const;

const deviceSchema = z.object({
  id: z.string(),
  label: z.string(),
  kind: z.enum(MediaDeviceKind)
});
const chooseSchema = z.object({
  kind: z.enum(MediaSourceKind),
  title: z.string()
});
const sourceSchema = z.object({
  id: z.string(),
  label: z.string(),
  surface: z.enum(DisplayCaptureSurfaceType).nullable(),
  width: nonNegativeSchema,
  height: nonNegativeSchema
});
const captureSchema = z.object({ sourceId: z.string() });
const frameSchema = z.object({ png: z.string() });

/** A microphone or speaker as the host lists it. */
export type MediaDevice = z.infer<typeof deviceSchema>;
/** The payload that asks the user for a screen, a window or a speaker. */
type ChooseSource = z.infer<typeof chooseSchema>;
/** What the user picked; a speaker has no surface and no size. */
export type MediaSource = z.infer<typeof sourceSchema>;
/** One picture of a shared screen or window, as a base64 PNG. */
type Frame = z.infer<typeof frameSchema>;

/** What each message of this area carries and what answering it returns. */
export interface MediaProtocolMap {
  [MediaMessageType.LIST_MEDIA_DEVICES]: ProtocolWithReturn<void, MediaDevice[]>;
  [MediaMessageType.CHOOSE_MEDIA_SOURCE]: ProtocolWithReturn<ChooseSource, MediaSource | null>;
  [MediaMessageType.CAPTURE_DISPLAY]: ProtocolWithReturn<z.infer<typeof captureSchema>, Frame | null>;
}

export const MEDIA_SCHEMAS = {
  [MediaMessageType.LIST_MEDIA_DEVICES]: {
    data: nothingSchema,
    returns: z.array(deviceSchema)
  },
  [MediaMessageType.CHOOSE_MEDIA_SOURCE]: {
    data: chooseSchema,
    returns: sourceSchema.nullable()
  },
  [MediaMessageType.CAPTURE_DISPLAY]: {
    data: captureSchema,
    returns: frameSchema.nullable()
  }
} as const satisfies Record<keyof MediaProtocolMap, MessageSchemas>;
