/** The native component each element stands for; the host has one widget factory per member. */
export const Tag = {
  PANEL: "panel",
  REVEAL: "reveal",
  LABEL: "label",
  LINK: "link",
  BUTTON: "button",
  TEXT_FIELD: "text-field",
  PASSWORD_FIELD: "password-field",
  NUMBER_FIELD: "number-field",
  SLIDER: "slider",
  TEXT_AREA: "text-area",
  CHECK_BOX: "check-box",
  COMBO_BOX: "combo-box",
  LIST: "list",
  SCROLL_PANE: "scroll-pane",
  SPLITTER: "splitter",
  TABS: "tabs",
  TAB: "tab",
  SEPARATOR: "separator",
  WEB_VIEW: "web-view",
  PROGRESS_BAR: "progress-bar",
  SPINNER: "spinner"
} as const;

/** One member of `Tag`. */
export type Tag = (typeof Tag)[keyof typeof Tag];
