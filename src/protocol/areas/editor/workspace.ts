import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The workspace: the host sends `filesChanged` (only while watched); the app sends the rest. */
export const WorkspaceMessageType = {
  WATCH_FILES: "watchFiles",
  FILES_CHANGED: "filesChanged",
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

/** Whether the host reports the files that change from now on. */
const watchFilesSchema = z.object({ isWatching: z.boolean() });

/** Files of the project that were created, changed, moved or deleted, gathered over a moment. */
const filesChangedSchema = z.object({ paths: pathsSchema });

/** `#rrggbb`, or `#rrggbbaa` for a colour that is not opaque. */
const hexColorSchema = z.string().regex(/^#(?:[\da-f]{6}|[\da-f]{8})$/u);
const themeColorsSchema = z.record(z.enum(ThemeColorKey), hexColorSchema);

/** A file whose references are wanted. */
const resolveReferencesSchema = z.object({ path: z.string().min(1) });

/** Keystrokes to type, each in the syntax of a shortcut (`control C`, `shift alt F10`, `ENTER`). */
const sendKeysSchema = z.object({ keys: z.array(z.string().min(1)).min(1) });

/** A page for the user's browser; only the web's own schemes are opened. */
const openInBrowserSchema = z.object({ url: z.url({ protocol: /^https?$/u }) });

/** The payload that starts or stops the reports of changed files. */
type WatchFiles = z.infer<typeof watchFilesSchema>;
/** The report of changed files: their absolute paths, each once. */
export type FilesChanged = z.infer<typeof filesChangedSchema>;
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
  [WorkspaceMessageType.WATCH_FILES]: ProtocolWithReturn<WatchFiles, void>;
  [WorkspaceMessageType.FILES_CHANGED]: ProtocolWithReturn<FilesChanged, void>;
  [WorkspaceMessageType.LIST_FONTS]: ProtocolWithReturn<void, string[]>;
  [WorkspaceMessageType.READ_THEME_COLORS]: ProtocolWithReturn<void, ThemeColors>;
  [WorkspaceMessageType.RESOLVE_REFERENCES]: ProtocolWithReturn<ResolveReferences, string[]>;
  [WorkspaceMessageType.SEND_KEYS]: ProtocolWithReturn<SendKeys, void>;
  [WorkspaceMessageType.OPEN_IN_BROWSER]: ProtocolWithReturn<OpenInBrowser, void>;
}

export const WORKSPACE_SCHEMAS = {
  [WorkspaceMessageType.WATCH_FILES]: {
    data: watchFilesSchema,
    returns: nothingSchema
  },
  [WorkspaceMessageType.FILES_CHANGED]: {
    data: filesChangedSchema,
    returns: nothingSchema
  },
  [WorkspaceMessageType.LIST_FONTS]: {
    data: nothingSchema,
    returns: pathsSchema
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
