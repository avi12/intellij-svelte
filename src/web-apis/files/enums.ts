// The closed sets of the file system pickers and FileSystemObserver, which `intellij-svelte/enums` hands plugins.

/** `FileSystemHandle.kind`. */
export const FileSystemHandleKind = {
  FILE: "file",
  DIRECTORY: "directory"
} as const;

/** One of `FileSystemHandleKind`'s values. */
export type FileSystemHandleKind = (typeof FileSystemHandleKind)[keyof typeof FileSystemHandleKind];

/** A picker's `startIn` by name, a folder of the user's home. */
export const WellKnownDirectory = {
  DESKTOP: "desktop",
  DOCUMENTS: "documents",
  DOWNLOADS: "downloads",
  MUSIC: "music",
  PICTURES: "pictures",
  VIDEOS: "videos"
} as const;

/** One of `WellKnownDirectory`'s values. */
export type WellKnownDirectory = (typeof WellKnownDirectory)[keyof typeof WellKnownDirectory];

/** `FileSystemChangeRecord.type`. A move is a `disappeared` and an `appeared`: Node cannot pair them. */
export const FileSystemChangeType = {
  APPEARED: "appeared",
  DISAPPEARED: "disappeared",
  MODIFIED: "modified",
  ERRORED: "errored"
} as const;

/** One of `FileSystemChangeType`'s values. */
export type FileSystemChangeType = (typeof FileSystemChangeType)[keyof typeof FileSystemChangeType];

/** The `type` of the object a `FileSystemWritableFileStream` takes as a command. */
export const WriteCommandType = {
  WRITE: "write",
  SEEK: "seek",
  TRUNCATE: "truncate"
} as const;

/** One of `WriteCommandType`'s values. */
export type WriteCommandType = (typeof WriteCommandType)[keyof typeof WriteCommandType];

/** A `FileReader`'s `readyState`, with the web's numbers. */
export const FileReaderState = {
  EMPTY: 0,
  LOADING: 1,
  DONE: 2
} as const;

/** One of `FileReaderState`'s values. */
export type FileReaderState = (typeof FileReaderState)[keyof typeof FileReaderState];
