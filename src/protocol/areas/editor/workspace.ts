import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { capabilityWaitSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The workspace: the app sends them all. */
export const WorkspaceMessageType = {
  LIST_FONTS: "listFonts",
  READ_THEME_COLORS: "readThemeColors",
  RESOLVE_REFERENCES: "resolveReferences",
  SEND_KEYS: "sendKeys",
  OPEN_IN_BROWSER: "openInBrowser"
} as const;

/** The colours `readThemeColors` answers with: always these, each from the editor's colour scheme or the UI theme. */
export const ThemeColorKey = {
  BACKGROUND: "background",
  FOREGROUND: "foreground",
  SELECTION: "selection",
  CARET: "caret",
  ACCENT: "accent",
  BORDER: "border",
  ERROR: "error",
  WARNING: "warning",
  INFO: "info",
  LINK: "link",
  LINE_NUMBER: "lineNumber",
  GUTTER_BACKGROUND: "gutterBackground"
} as const;

/** One of `ThemeColorKey`'s values. */
export type ThemeColorKey = (typeof ThemeColorKey)[keyof typeof ThemeColorKey];

const pathsSchema = z.array(z.string());

/** One installed font, as the web's `FontData` names it. */
const fontSchema = z.object({
  family: z.string(),
  fullName: z.string(),
  postscriptName: z.string()
});

/** `#rrggbb`, or `#rrggbbaa` for a colour that is not opaque. */
const hexColorSchema = z.string().regex(/^#(?:[\da-f]{6}|[\da-f]{8})$/u);
const themeColorsSchema = z.record(z.enum(ThemeColorKey), hexColorSchema);

/** A file whose references are wanted. */
const resolveReferencesSchema = capabilityWaitSchema.extend({ path: z.string().min(1) });

/** Keystrokes to type, each in the syntax of a shortcut (`control C`, `shift alt F10`, `ENTER`). */
const sendKeysSchema = z.object({ keys: z.array(z.string().min(1)).min(1) });

/** A page for the user's browser; only the web's own schemes are opened. */
const openInBrowserSchema = z.object({ url: z.url({ protocol: /^https?$/u }) });

/** An installed font as the host lists it. */
type InstalledFont = z.infer<typeof fontSchema>;
/** The answer about the theme: a colour for every `ThemeColorKey`. */
export type ThemeColors = z.infer<typeof themeColorsSchema>;
/** The payload naming the file whose references are resolved. */
type ResolveReferences = z.infer<typeof resolveReferencesSchema>;
/** The payload listing the keystrokes to type. */
type SendKeys = z.infer<typeof sendKeysSchema>;
/** The payload naming the page to open. */
type OpenInBrowser = z.infer<typeof openInBrowserSchema>;

/** What each message of this area carries and what answering it returns. */
export interface WorkspaceProtocolMap {
  [WorkspaceMessageType.LIST_FONTS]: ProtocolWithReturn<void, InstalledFont[]>;
  [WorkspaceMessageType.READ_THEME_COLORS]: ProtocolWithReturn<void, ThemeColors>;
  [WorkspaceMessageType.RESOLVE_REFERENCES]: ProtocolWithReturn<ResolveReferences, string[]>;
  [WorkspaceMessageType.SEND_KEYS]: ProtocolWithReturn<SendKeys, void>;
  [WorkspaceMessageType.OPEN_IN_BROWSER]: ProtocolWithReturn<OpenInBrowser, void>;
}

export const WORKSPACE_SCHEMAS = {
  [WorkspaceMessageType.LIST_FONTS]: {
    data: nothingSchema,
    returns: z.array(fontSchema)
  },
  [WorkspaceMessageType.READ_THEME_COLORS]: {
    data: nothingSchema,
    returns: themeColorsSchema
  },
  [WorkspaceMessageType.RESOLVE_REFERENCES]: {
    data: resolveReferencesSchema,
    returns: pathsSchema
  },
  [WorkspaceMessageType.SEND_KEYS]: {
    data: sendKeysSchema,
    returns: nothingSchema
  },
  [WorkspaceMessageType.OPEN_IN_BROWSER]: {
    data: openInBrowserSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof WorkspaceProtocolMap, MessageSchemas>;
