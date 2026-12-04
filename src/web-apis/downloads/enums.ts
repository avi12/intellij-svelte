// The closed sets of chrome.downloads, which `intellij-svelte/enums` hands plugins.

/** Where a download stands, as `chrome.downloads.State`. */
export const DownloadState = {
  IN_PROGRESS: "in_progress",
  INTERRUPTED: "interrupted",
  COMPLETE: "complete"
} as const;

/** One of `DownloadState`'s values. */
export type DownloadState = (typeof DownloadState)[keyof typeof DownloadState];

/** What to do when the file exists, as `chrome.downloads.FilenameConflictAction`. */
export const FilenameConflictAction = {
  UNIQUIFY: "uniquify",
  OVERWRITE: "overwrite",
  PROMPT: "prompt"
} as const;

/** One of `FilenameConflictAction`'s values. */
export type FilenameConflictAction = (typeof FilenameConflictAction)[keyof typeof FilenameConflictAction];

/** The methods a download may use, as `chrome.downloads.HttpMethod`. */
export const DownloadHttpMethod = {
  GET: "GET",
  POST: "POST"
} as const;

/** One of `DownloadHttpMethod`'s values. */
export type DownloadHttpMethod = (typeof DownloadHttpMethod)[keyof typeof DownloadHttpMethod];

/** Why a download was interrupted: the `chrome.downloads.InterruptReason`s the IDE can tell apart. */
export const InterruptReason = {
  FILE_FAILED: "FILE_FAILED",
  FILE_ACCESS_DENIED: "FILE_ACCESS_DENIED",
  NETWORK_FAILED: "NETWORK_FAILED",
  NETWORK_TIMEOUT: "NETWORK_TIMEOUT",
  SERVER_FAILED: "SERVER_FAILED",
  SERVER_BAD_CONTENT: "SERVER_BAD_CONTENT",
  SERVER_NO_RANGE: "SERVER_NO_RANGE",
  SERVER_UNAUTHORIZED: "SERVER_UNAUTHORIZED",
  SERVER_FORBIDDEN: "SERVER_FORBIDDEN",
  USER_CANCELED: "USER_CANCELED"
} as const;

/** One of `InterruptReason`'s values. */
export type InterruptReason = (typeof InterruptReason)[keyof typeof InterruptReason];
