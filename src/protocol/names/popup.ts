/** The side of its anchor a `Popup` prefers; the host flips it where there is no room. */
export const PopupPlacement = {
  BOTTOM: "bottom",
  TOP: "top"
} as const;

/** One member of `PopupPlacement`. */
export type PopupPlacement = (typeof PopupPlacement)[keyof typeof PopupPlacement];
