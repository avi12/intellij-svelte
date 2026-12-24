import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * The life of the link: the handshake, the IDE's look (the host sends `themeChanged`), giving up a request, and the
 * goodbye.
 */
export const SessionMessageType = {
  HELLO: "hello",
  THEME_CHANGED: "themeChanged",
  ENVIRONMENT_CHANGED: "environmentChanged",
  /** The app no longer wants the answer to one of its requests: the host ends the work on it. */
  CANCEL_REQUEST: "cancelRequest",
  SHUTDOWN: "shutdown"
} as const;

/** `#rrggbb`, or `#rrggbbaa` for a color that lets something through. */
const HEX_COLOR = /^#[\da-f]{6}(?:[\da-f]{2})?$/u;

/** The version handshake: the first message from each end. */
const helloSchema = z.object({ version: z.int().positive() });

/** The IDE's look changed; `isDark` is what a component needs to pick its icons. */
const themeSchema = z.object({
  isDark: z.boolean(),
  name: z.string()
});

/** The parts of a font as shares of its size: what the units `ex`, `ch`, `cap`, `ic` and `lh` read. */
const fontMeasuresSchema = z.object({
  exHeight: z.number(),
  zeroWidth: z.number(),
  capHeight: z.number(),
  ideographWidth: z.number(),
  lineHeight: z.number()
});

/**
 * What the IDE can say about the user's setup, for `@media` and `matchMedia`; sent on connect and whenever it
 * changes. A `null` is a feature the platform cannot answer: a query on it matches nothing, with a warning.
 */
const environmentSchema = z.object({
  reducedMotion: z.enum(["reduce", "no-preference"]).nullable(),
  contrast: z.enum(["no-preference", "more", "less", "custom"]).nullable(),
  reducedTransparency: z.enum(["reduce", "no-preference"]).nullable(),
  forcedColors: z.enum(["active", "none"]).nullable(),
  /** Device pixels per CSS pixel (`resolution`). */
  scale: z.number().positive(),
  hover: z.enum(["hover", "none"]).nullable(),
  anyHover: z.enum(["hover", "none"]).nullable(),
  pointer: z.enum(["fine", "coarse", "none"]).nullable(),
  anyPointer: z.enum(["fine", "coarse", "none"]).nullable(),
  update: z.enum(["fast", "slow", "none"]).nullable(),
  scripting: z.enum(["enabled", "initial-only", "none"]).nullable(),
  displayMode: z.enum(["browser", "minimal-ui", "standalone", "fullscreen"]).nullable(),
  /** The IDE's UI language as a BCP 47 tag (`en-US`, `he`): what `i18n.getUILanguage()` answers. */
  locale: z.string().min(1),
  /** Bits per color channel (`color`). */
  colorBits: z.int().nonnegative().nullable(),
  /** The system colors of CSS (`canvas`, `buttontext`) in the IDE's theme; an older host does not send them. */
  systemColors: z.record(z.string(), z.string().regex(HEX_COLOR)).optional(),
  /** How large the parts of the IDE's fonts are, by family (the UI's own under `""`); an older host does not say. */
  fonts: z.record(z.string(), fontMeasuresSchema).optional(),
  /** `inverted-colors`; an older host does not send it, nor the screen. */
  invertedColors: z.enum(["none", "inverted"]).nullable().optional(),
  /** The main screen in CSS pixels (`device-width`). */
  screenWidth: z.number().positive().nullable().optional(),
  screenHeight: z.number().positive().nullable().optional()
});

/** The id of the request that is given up, as its frame carries it. */
const cancelRequestSchema = z.object({ requestId: nonNegativeSchema });

/** The payload of the handshake: the protocol version the sender speaks. */
type Hello = z.infer<typeof helloSchema>;
/** The payload of a theme change: whether the look is dark, and what the IDE calls it. */
export type Theme = z.infer<typeof themeSchema>;

/** The payload of an environment change: each media feature the IDE reports, or `null` for one it cannot answer. */
export type HostEnvironment = z.infer<typeof environmentSchema>;

/** What each message of this area carries and what answering it returns. */
export interface SessionProtocolMap {
  [SessionMessageType.HELLO]: ProtocolWithReturn<Hello, Hello>;
  [SessionMessageType.THEME_CHANGED]: ProtocolWithReturn<Theme, void>;
  [SessionMessageType.ENVIRONMENT_CHANGED]: ProtocolWithReturn<HostEnvironment, void>;
  [SessionMessageType.CANCEL_REQUEST]: ProtocolWithReturn<z.infer<typeof cancelRequestSchema>, void>;
  [SessionMessageType.SHUTDOWN]: ProtocolWithReturn<void, void>;
}

export const SESSION_SCHEMAS = {
  [SessionMessageType.HELLO]: {
    data: helloSchema,
    returns: helloSchema
  },
  [SessionMessageType.THEME_CHANGED]: {
    data: themeSchema,
    returns: nothingSchema
  },
  [SessionMessageType.ENVIRONMENT_CHANGED]: {
    data: environmentSchema,
    returns: nothingSchema
  },
  [SessionMessageType.CANCEL_REQUEST]: {
    data: cancelRequestSchema,
    returns: nothingSchema
  },
  [SessionMessageType.SHUTDOWN]: {
    data: nothingSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof SessionProtocolMap, MessageSchemas>;
