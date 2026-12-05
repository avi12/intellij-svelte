/** `chrome.printing.PrinterSource`: who added the printer. The IDE knows only the user's own. */
export const PrinterSource = {
  USER: "USER",
  POLICY: "POLICY"
} as const;

/** `chrome.printing.SubmitJobStatus`. */
export const PrintJobStatus = {
  OK: "OK",
  USER_REJECTED: "USER_REJECTED"
} as const;

/** The `color.type` of a print ticket. */
export const PrintColorType = {
  STANDARD_COLOR: "STANDARD_COLOR",
  STANDARD_MONOCHROME: "STANDARD_MONOCHROME"
} as const;

/** The `duplex.type` of a print ticket. */
export const PrintDuplexType = {
  NO_DUPLEX: "NO_DUPLEX",
  LONG_EDGE: "LONG_EDGE",
  SHORT_EDGE: "SHORT_EDGE"
} as const;

/** The `page_orientation.type` of a print ticket. */
export const PrintOrientationType = {
  PORTRAIT: "PORTRAIT",
  LANDSCAPE: "LANDSCAPE"
} as const;

/** One of the values of `PrinterSource`. */
export type PrinterSource = (typeof PrinterSource)[keyof typeof PrinterSource];
/** One of the values of `PrintJobStatus`. */
export type PrintJobStatus = (typeof PrintJobStatus)[keyof typeof PrintJobStatus];
/** One of the values of `PrintColorType`. */
export type PrintColorType = (typeof PrintColorType)[keyof typeof PrintColorType];
/** One of the values of `PrintDuplexType`. */
export type PrintDuplexType = (typeof PrintDuplexType)[keyof typeof PrintDuplexType];
/** One of the values of `PrintOrientationType`. */
export type PrintOrientationType = (typeof PrintOrientationType)[keyof typeof PrintOrientationType];
