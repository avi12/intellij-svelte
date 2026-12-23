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

/** The pseudo-classes the host drives with events; the others come from an element's own attributes. */
export const HOST_STATES = ["hover", "active", "focus"] as const;

/** One state the host reports. */
export type HostState = (typeof HOST_STATES)[number];
