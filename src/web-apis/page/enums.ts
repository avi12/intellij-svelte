// The closed sets of the page's web APIs (clipboard, visibility), which `intellij-svelte/enums` hands plugins.

/** The formats a `ClipboardItem` can have. */
export const ClipboardMimeType = {
  TEXT: "text/plain",
  HTML: "text/html",
  PNG: "image/png"
} as const;

/** One of `ClipboardMimeType`'s values. */
export type ClipboardMimeType = (typeof ClipboardMimeType)[keyof typeof ClipboardMimeType];

/** `document.visibilityState`: `hidden` while the project's window is minimized. */
export const DocumentVisibilityState = {
  VISIBLE: "visible",
  HIDDEN: "hidden"
} as const;

/** One of `DocumentVisibilityState`'s values. */
export type DocumentVisibilityState = (typeof DocumentVisibilityState)[keyof typeof DocumentVisibilityState];
