import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema, optionalTextSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";
import { BookmarkMnemonic } from "#src/web-apis/bookmarks/enums.js";

/** The messages of chrome.bookmarks, chrome.history, chrome.sessions and chrome.topSites. */
export const BookmarksMessageType = {
  READ_BOOKMARKS: "readBookmarks",
  ADD_BOOKMARK_GROUP: "addBookmarkGroup",
  CHANGE_BOOKMARK_GROUP: "changeBookmarkGroup",
  REMOVE_BOOKMARK_GROUP: "removeBookmarkGroup",
  ADD_BOOKMARK: "addBookmark",
  CHANGE_BOOKMARK: "changeBookmark",
  REMOVE_BOOKMARK: "removeBookmark",
  READ_HISTORY: "readHistory",
  DELETE_HISTORY: "deleteHistory",
  READ_CLOSED_FILES: "readClosedFiles",
  RESTORE_CLOSED_FILE: "restoreClosedFile",
  READ_RECENT_PROJECTS: "readRecentProjects",
  WATCH_HOST: "watchHost",
  BOOKMARKS_CHANGED: "bookmarksChanged",
  FILE_VISITED: "fileVisited",
  CLOSED_FILES_CHANGED: "closedFilesChanged"
} as const;

/** What the host can be asked to report while it is listened to. */
export const WatchTopic = {
  BOOKMARKS: "bookmarks",
  VISITS: "visits",
  CLOSED_FILES: "closedFiles"
} as const;

/** One of `WatchTopic`'s values. */
export type WatchTopic = (typeof WatchTopic)[keyof typeof WatchTopic];

const mnemonicSchema = z.enum(BookmarkMnemonic).nullable();
/** A line counted from 0, or `null` for a bookmark of a whole file or folder. */
const lineSchema = nonNegativeSchema.nullable();

const placeShape = {
  path: z.string(),
  line: lineSchema
};
const groupNameSchema = z.object({ name: z.string() });
const entrySchema = z.object({
  ...placeShape,
  title: z.string(),
  mnemonic: mnemonicSchema
});
const groupSchema = groupNameSchema.extend({
  isDefault: z.boolean(),
  bookmarks: z.array(entrySchema)
});
const changeGroupSchema = groupNameSchema.extend({
  newName: optionalTextSchema,
  /** Whether to make it the group new bookmarks go to. */
  shouldBeDefault: z.boolean()
});
/** `group` is `null` for the default group, made when the project has none. */
const addBookmarkSchema = entrySchema.extend({ group: optionalTextSchema });
const bookmarkPlaceSchema = z.object({
  group: z.string(),
  ...placeShape
});
const changeBookmarkSchema = bookmarkPlaceSchema.extend({
  /** `null` keeps the title. */
  title: optionalTextSchema,
  mnemonic: mnemonicSchema,
  isMnemonicChanged: z.boolean()
});

const pathSchema = z.object({ path: z.string() });
const closedFileSchema = pathSchema.extend({
  id: z.string(),
  closedAt: nonNegativeSchema
});
const recentProjectSchema = pathSchema.extend({ name: z.string() });
const watchSchema = z.object({
  topic: z.enum(WatchTopic),
  isWatching: z.boolean()
});

/** A bookmark group as the host reads it. */
export type BookmarkGroupSnapshot = z.infer<typeof groupSchema>;
/** The payload that adds a bookmark. */
export type AddBookmark = z.infer<typeof addBookmarkSchema>;
/** The payload naming one bookmark of one group. */
export type BookmarkPlace = z.infer<typeof bookmarkPlaceSchema>;
/** The payload that changes a bookmark. */
export type ChangeBookmark = z.infer<typeof changeBookmarkSchema>;
/** The payload that renames a group or makes it the default. */
export type ChangeBookmarkGroup = z.infer<typeof changeGroupSchema>;
/** A file closed since the plugin started. */
export type ClosedFile = z.infer<typeof closedFileSchema>;
/** A project the IDE offers to reopen. */
export type RecentProject = z.infer<typeof recentProjectSchema>;

/** What each message of this area carries and what answering it returns. */
export interface BookmarksProtocolMap {
  [BookmarksMessageType.READ_BOOKMARKS]: ProtocolWithReturn<void, BookmarkGroupSnapshot[]>;
  [BookmarksMessageType.ADD_BOOKMARK_GROUP]: ProtocolWithReturn<z.infer<typeof groupNameSchema>, void>;
  [BookmarksMessageType.CHANGE_BOOKMARK_GROUP]: ProtocolWithReturn<ChangeBookmarkGroup, void>;
  [BookmarksMessageType.REMOVE_BOOKMARK_GROUP]: ProtocolWithReturn<z.infer<typeof groupNameSchema>, void>;
  /** Answers the name of the group the bookmark went to. */
  [BookmarksMessageType.ADD_BOOKMARK]: ProtocolWithReturn<AddBookmark, string>;
  [BookmarksMessageType.CHANGE_BOOKMARK]: ProtocolWithReturn<ChangeBookmark, void>;
  [BookmarksMessageType.REMOVE_BOOKMARK]: ProtocolWithReturn<BookmarkPlace, void>;
  /** The paths of the files the editor remembers, the latest first. */
  [BookmarksMessageType.READ_HISTORY]: ProtocolWithReturn<void, string[]>;
  /** A `null` path forgets every file. */
  [BookmarksMessageType.DELETE_HISTORY]: ProtocolWithReturn<{ path: string | null }, void>;
  [BookmarksMessageType.READ_CLOSED_FILES]: ProtocolWithReturn<void, ClosedFile[]>;
  /** A `null` id reopens the latest; answers `null` when there is nothing to reopen. */
  [BookmarksMessageType.RESTORE_CLOSED_FILE]: ProtocolWithReturn<{ id: string | null }, ClosedFile | null>;
  [BookmarksMessageType.READ_RECENT_PROJECTS]: ProtocolWithReturn<void, RecentProject[]>;
  [BookmarksMessageType.WATCH_HOST]: ProtocolWithReturn<z.infer<typeof watchSchema>, void>;
  [BookmarksMessageType.BOOKMARKS_CHANGED]: ProtocolWithReturn<void, void>;
  [BookmarksMessageType.FILE_VISITED]: ProtocolWithReturn<z.infer<typeof pathSchema>, void>;
  [BookmarksMessageType.CLOSED_FILES_CHANGED]: ProtocolWithReturn<void, void>;
}

export const BOOKMARKS_SCHEMAS = {
  [BookmarksMessageType.READ_BOOKMARKS]: {
    data: nothingSchema,
    returns: z.array(groupSchema)
  },
  [BookmarksMessageType.ADD_BOOKMARK_GROUP]: {
    data: groupNameSchema,
    returns: nothingSchema
  },
  [BookmarksMessageType.CHANGE_BOOKMARK_GROUP]: {
    data: changeGroupSchema,
    returns: nothingSchema
  },
  [BookmarksMessageType.REMOVE_BOOKMARK_GROUP]: {
    data: groupNameSchema,
    returns: nothingSchema
  },
  [BookmarksMessageType.ADD_BOOKMARK]: {
    data: addBookmarkSchema,
    returns: z.string()
  },
  [BookmarksMessageType.CHANGE_BOOKMARK]: {
    data: changeBookmarkSchema,
    returns: nothingSchema
  },
  [BookmarksMessageType.REMOVE_BOOKMARK]: {
    data: bookmarkPlaceSchema,
    returns: nothingSchema
  },
  [BookmarksMessageType.READ_HISTORY]: {
    data: nothingSchema,
    returns: z.array(z.string())
  },
  [BookmarksMessageType.DELETE_HISTORY]: {
    data: z.object({ path: optionalTextSchema }),
    returns: nothingSchema
  },
  [BookmarksMessageType.READ_CLOSED_FILES]: {
    data: nothingSchema,
    returns: z.array(closedFileSchema)
  },
  [BookmarksMessageType.RESTORE_CLOSED_FILE]: {
    data: z.object({ id: optionalTextSchema }),
    returns: closedFileSchema.nullable()
  },
  [BookmarksMessageType.READ_RECENT_PROJECTS]: {
    data: nothingSchema,
    returns: z.array(recentProjectSchema)
  },
  [BookmarksMessageType.WATCH_HOST]: {
    data: watchSchema,
    returns: nothingSchema
  },
  [BookmarksMessageType.BOOKMARKS_CHANGED]: {
    data: nothingSchema,
    returns: nothingSchema
  },
  [BookmarksMessageType.FILE_VISITED]: {
    data: pathSchema,
    returns: nothingSchema
  },
  [BookmarksMessageType.CLOSED_FILES_CHANGED]: {
    data: nothingSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof BookmarksProtocolMap, MessageSchemas>;
