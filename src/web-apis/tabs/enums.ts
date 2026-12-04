// The closed sets of chrome.tabs and chrome.windows, which `intellij-svelte/enums` hands plugins.

/** How a window is shown, as `chrome.windows.WindowState`; the IDE does not tell its full screen apart. */
export const WindowState = {
  NORMAL: "normal",
  MINIMIZED: "minimized",
  MAXIMIZED: "maximized"
} as const;

/** One of `WindowState`'s values. */
export type WindowState = (typeof WindowState)[keyof typeof WindowState];

/** The kind of a window, as `chrome.windows.WindowType`: every project window is a normal one. */
export const WindowType = { NORMAL: "normal" } as const;

/** One of `WindowType`'s values. */
export type WindowType = (typeof WindowType)[keyof typeof WindowType];
