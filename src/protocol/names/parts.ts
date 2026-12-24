// The closed sets of the style engine that the renderer and the host name too. The engine
// (`native/crates/style-engine/src/selectors/parts.rs`, whose tests check the two agree) decides what they do.

/** One styleable part of a component; the keys of the `parts` object of the `style` attribute. */
export const Part = {
  PLACEHOLDER: "placeholder",
  SELECTION: "selection",
  TRACK: "track",
  FILL: "fill",
  TOOLTIP: "tooltip",
  BEFORE: "before",
  AFTER: "after",
  BACKDROP: "backdrop",
  CHECKMARK: "checkmark",
  PICKER: "picker",
  PICKER_ICON: "picker-icon"
} as const;

/**
 * What the host says of an element with events: three pseudo-classes (the others come from an element's own
 * attributes), and what `scroll-state()` asks of a scroll pane: where it can scroll to, and where it went last.
 */
export const HOST_STATES = [
  "hover",
  "active",
  "focus",
  "scrollable-top",
  "scrollable-right",
  "scrollable-bottom",
  "scrollable-left",
  "scrolled-top",
  "scrolled-right",
  "scrolled-bottom",
  "scrolled-left"
] as const;

/** One state the host reports. */
export type HostState = (typeof HOST_STATES)[number];
