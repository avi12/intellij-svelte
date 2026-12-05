/** `chrome.offscreen.Reason`: why a plugin wants a hidden document. */
export const OffscreenReason = {
  TESTING: "TESTING",
  AUDIO_PLAYBACK: "AUDIO_PLAYBACK",
  IFRAME_SCRIPTING: "IFRAME_SCRIPTING",
  DOM_SCRAPING: "DOM_SCRAPING",
  BLOBS: "BLOBS",
  DOM_PARSER: "DOM_PARSER",
  USER_MEDIA: "USER_MEDIA",
  DISPLAY_MEDIA: "DISPLAY_MEDIA",
  WEB_RTC: "WEB_RTC",
  CLIPBOARD: "CLIPBOARD",
  LOCAL_STORAGE: "LOCAL_STORAGE",
  WORKERS: "WORKERS",
  BATTERY_STATUS: "BATTERY_STATUS",
  MATCH_MEDIA: "MATCH_MEDIA",
  GEOLOCATION: "GEOLOCATION"
} as const;

/** One of the values of `OffscreenReason`. */
export type OffscreenReason = (typeof OffscreenReason)[keyof typeof OffscreenReason];
