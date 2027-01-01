import type {
  NumberEvent,
  SelectedEvent,
  SelectedIndexEvent,
  SelectionRangeEvent,
  ValueEvent
} from "#src/protocol/names/widget-events.js";

import type { ClickableProps, TextProps, WidgetProps } from "./base.ts";

/** The props of `Button`; `isDefault` marks the one Enter presses. */
export interface ButtonProps extends ClickableProps {
  /** Whether Enter presses it. */
  isDefault?: boolean;
}

/** The props of `TextField`: one line of text, with Enter reported as `onsubmit`. */
export interface TextFieldProps extends WidgetProps {
  /** The text. */
  value?: string;
  /** Shows dots for what is typed (for a token or a key); `value` is still the text. */
  isPassword?: boolean;
  /** The hint shown while the field is empty. */
  placeholder?: string;
  /** Whether it must be filled in: an empty one is `:required` and `:invalid` to a stylesheet. */
  isRequired?: boolean;
  /** Auto completion: a list of those that hold what is typed; choosing one reports it as `onsubmit`. */
  suggestions?: readonly string[];
  /** Called as the user types. */
  oninput?(event: ValueEvent): void;
  /** Called when the user presses Enter. */
  onsubmit?(event: ValueEvent): void;
}

/** The props of `NumberField`: a number the user types or steps by `step`, kept between `min` and `max`. */
export interface NumberFieldProps extends WidgetProps {
  /** The number. */
  value?: number;
  /** The least the number may be. */
  min?: number;
  /** The most the number may be. */
  max?: number;
  /** How much the arrows change the number. */
  step?: number;
  /** Called as the user changes the number. */
  oninput?(event: NumberEvent): void;
}

/** The props of `Slider`: a number picked by dragging, reported when the drag ends. */
export type SliderProps = NumberFieldProps;

/**
 * The props of `TextArea`: text over several lines, wrapped to its width. Enter is a new line, unless `onsubmit` is
 * given: then Enter submits and Shift+Enter is the new line. Tab and Shift+Tab move to the next and the previous
 * control, as in a web page.
 */
export interface TextAreaProps extends WidgetProps {
  /** The text. */
  value?: string;
  /** How many lines are visible at once. */
  rows?: number;
  /** The hint shown while the area is empty. */
  placeholder?: string;
  /** Shows the text without letting it be changed; the user can still select and copy it. */
  isReadOnly?: boolean;
  /** Whether it must be filled in: an empty one is `:required` and `:invalid` to a stylesheet. */
  isRequired?: boolean;
  /** Called as the user types. */
  oninput?(event: ValueEvent): void;
  /** Called when the user presses Enter without Shift. */
  onsubmit?(event: ValueEvent): void;
  /** Called when the caret or the selection moves. */
  onselectionchange?(event: SelectionRangeEvent): void;
}

/** The props of `CheckBox`; its child is the text beside the box. */
export interface CheckBoxProps extends TextProps {
  /** Whether the box is checked. */
  isSelected?: boolean;
  /** Whether it must be checked: an unchecked one is `:required` and `:invalid` to a stylesheet. */
  isRequired?: boolean;
  /** Called when the user checks or unchecks the box. */
  onchange?(event: SelectedEvent): void;
}

/** The props of `Radio`; its child is the text beside the button. */
export interface RadioProps<Value> extends TextProps {
  /** What this button stands for. */
  value: Value;
  /** The chosen value of the buttons that share it; bind it: `bind:group={size}`. */
  group?: Value;
  /** Called when the user chooses this button. */
  onchange?(event: { value: Value }): void;
}

/** The props of `Switch`; its child is the text beside the switch. */
export interface SwitchProps extends TextProps {
  /** Whether the switch is on. */
  isSelected?: boolean;
  /** Called when the user flips the switch. */
  onchange?(event: SelectedEvent): void;
}

/** An item of a `ComboBox` that shows more than text. */
export interface ComboBoxItem {
  /** What it shows. */
  text: string;
  /** An `AllIcons` name, shown before the text. */
  icon?: string;
  /** An image file by absolute path or `file:` URL, shown before the text. */
  iconSrc?: string;
  /** The title of a group that starts at this item: the list draws it above the item, with a separator. */
  heading?: string;
}

/** The props of `ComboBox`: a drop-down the user picks one item from, by index. */
export interface ComboBoxProps extends WidgetProps {
  /** Each item: its text, or an object with an icon or a group's heading. */
  items: readonly (string | ComboBoxItem)[];
  /** The index of the selected item, from zero. */
  selectedIndex?: number;
  /** Whether an item must be chosen: one with none (`selectedIndex` of -1) is `:required` and `:invalid` to a stylesheet. */
  isRequired?: boolean;
  /** Typing in the box jumps to the item that matches. */
  isSearchable?: boolean;
  /** Called when the user selects another item. */
  onchange?(event: SelectedIndexEvent): void;
  /** While the box is too narrow for the chosen item's text, its tooltip starts with that text. */
  isCutOffValueInTooltip?: boolean;
  /** The box shows no list of its own: show yours from `onopen`, usually in a `Popup` anchored on the box. */
  hasOwnPopup?: boolean;
  /** With `hasOwnPopup`, called when the user opens the box. */
  onopen?(): void;
}

/** The props of `SearchField`: the IDE's search field, with a magnifier, a clear button and a history list. */
export interface SearchFieldProps extends WidgetProps {
  /** The text. */
  value?: string;
  /** The hint shown while the field is empty. */
  placeholder?: string;
  /** Whether it must be filled in: an empty one is `:required` and `:invalid` to a stylesheet. */
  isRequired?: boolean;
  /** The searches the history list offers, newest first; pressing Enter also adds the text to it. */
  history?: readonly string[];
  /** Called as the user types. */
  oninput?(event: ValueEvent): void;
  /** Called when the user presses Enter. */
  onsubmit?(event: ValueEvent): void;
}
