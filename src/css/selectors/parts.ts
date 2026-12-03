import { WireKey } from "#src/css/values/properties.js";
import { Tag } from "#src/protocol/names/tag.js";

// The parts of a component a stylesheet can reach with a pseudo-element, and the one place that says so: the
// selector parser reads `PSEUDO_ELEMENTS`, the cascade resolves a part's rules apart from the element's own and
// carries the result under `WireKey.PARTS` (`{ track: { backgroundColor }, ... }`), and the host paints it.

/** One styleable part of a component; the keys of the `parts` object of the `style` attribute. */
export const Part = {
  PLACEHOLDER: "placeholder",
  SELECTION: "selection",
  TRACK: "track",
  FILL: "fill",
  TOOLTIP: "tooltip"
} as const;

/** One member of `Part`. */
export type Part = (typeof Part)[keyof typeof Part];

/** The pseudo-element each part is written as, with the web's names for the progress bar's two parts. */
export const PSEUDO_ELEMENTS: Readonly<Record<string, Part>> = {
  placeholder: Part.PLACEHOLDER,
  selection: Part.SELECTION,
  "-webkit-progress-bar": Part.TRACK,
  "-webkit-progress-value": Part.FILL,
  "-moz-progress-bar": Part.FILL,
  "-intellij-tooltip": Part.TOOLTIP
};

const TEXT_INPUTS = ["text-field", "password-field", "number-field", "text-area"];

/** The tags each part exists on. */
export const PART_TAGS: Readonly<Record<Part, readonly string[]>> = {
  [Part.PLACEHOLDER]: TEXT_INPUTS,
  [Part.SELECTION]: [...TEXT_INPUTS, "list"],
  [Part.TRACK]: ["progress-bar"],
  [Part.FILL]: ["progress-bar"],
  [Part.TOOLTIP]: Object.values(Tag)
};

/** The style keys the host reads from each part; the rest of what a rule writes there does nothing. */
export const PART_KEYS: Readonly<Record<Part, readonly string[]>> = {
  [Part.PLACEHOLDER]: [WireKey.COLOR],
  [Part.SELECTION]: [WireKey.COLOR, WireKey.BACKGROUND_COLOR],
  [Part.TRACK]: [WireKey.BACKGROUND_COLOR, WireKey.BORDER_RADIUS, WireKey.BORDER_COLOR, WireKey.BORDER_WIDTH],
  [Part.FILL]: [WireKey.BACKGROUND_COLOR, WireKey.BORDER_RADIUS],
  [Part.TOOLTIP]: [WireKey.MAX_WIDTH]
};

/** The pseudo-classes the host drives with events; the others come from an element's own attributes. */
export const HOST_STATES = ["hover", "active", "focus"] as const;

/** One state the host reports. */
export type HostState = (typeof HOST_STATES)[number];
