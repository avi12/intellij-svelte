import type { Snippet } from "svelte";
import type { ClassValue } from "svelte/elements";

import type { IconName } from "#src/icons/generated/icon-names.js";
import type { WebViewMessageEvent } from "#src/protocol/areas/ui/web-view.js";
import type { NumberEvent, SelectedEvent, SelectedIndexEvent, ValueEvent } from "#src/protocol/names/widget-events.js";

/** What every component takes. */
export interface WidgetProps {
  /** Whether the user can use it; a disabled component is shown dimmed. */
  isEnabled?: boolean;
  /** Whether it is shown at all. */
  isVisible?: boolean;
  /** The text shown when the pointer rests on it. */
  tooltip?: string;
  /** What a stylesheet's `#name` selector picks it by. */
  id?: string;
  /** The classes the stylesheets' `.name` selectors pick it by: `class="row"`, or the array and object forms. */
  class?: ClassValue;
  /** Declarations for this component alone, written as in CSS: `style="flex: 1; width: 120px"`. */
  style?: string;
}

/** A component with other components inside it. */
export interface ContainerProps extends WidgetProps {
  /** What is inside it. */
  children?: Snippet;
}

/** The props of `Panel`: how it arranges its children is its CSS (`display`, `gap`, `padding`), never a prop. */
export type PanelProps = ContainerProps;

/** The props of `Reveal`: one child, which slides into view and out of it. */
export interface RevealProps extends ContainerProps {
  /** Whether the child is in view. */
  isOpen: boolean;
}

/** The props of `Splitter`: two children with a divider the user drags. */
export interface SplitterProps extends ContainerProps {
  /** Whether the split is vertical (see `proportion` for where the divider sits). */
  isVertical?: boolean;
  /** The share of the first child, from 0 to 1. */
  proportion?: number;
}

/** The props of `Tabs`: `Tab` children, of which the selected one shows. */
export interface TabsProps extends ContainerProps {
  /** The index of the selected item, from zero. */
  selectedIndex?: number;
  /** Called when the user selects another item. */
  onchange?(event: SelectedIndexEvent): void;
}

/** The props of `Tab`: one page of a `Tabs`, with the title on its header. */
/** What a component that can show an icon takes: one of the IDE's by name, or an image file by its path. */
export interface IconedProps {
  /** An icon of the IDE, named as code names it: `icon="AllIcons.Actions.Copy"`; the IDE draws its dark variant. */
  icon?: IconName;
  /** An `.svg`, `.png` or `.gif` file by absolute path, like `publicPath("icons/run.svg")`; a `_dark` sibling is used in dark themes. */
  iconSrc?: string;
}

/** What a tab takes: its title, and an icon if it has one. */
export interface TabProps extends ContainerProps, IconedProps {
  /** The text on the tab's header. */
  title: string;
}

/** A component whose text is its child: `<Button>Run</Button>`. */
export interface TextProps extends WidgetProps {
  /** What is inside it. */
  children?: Snippet;
}

/** The props of `Label`: text that is read, not pressed. */
export interface LabelProps extends TextProps, IconedProps {
  /** Whether the text is bold. */
  isBold?: boolean;
}

/** What a component the user presses takes; `Link` takes exactly this. */
export interface ClickableProps extends TextProps, IconedProps {
  /** Called when the user presses it. */
  onclick?(): void;
}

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
 * given: then Enter submits and Shift+Enter is the new line.
 */
export interface TextAreaProps extends WidgetProps {
  /** The text. */
  value?: string;
  /** How many lines are visible at once. */
  rows?: number;
  /** The hint shown while the area is empty. */
  placeholder?: string;
  /** Called as the user types. */
  oninput?(event: ValueEvent): void;
  /** Called when the user presses Enter without Shift. */
  onsubmit?(event: ValueEvent): void;
}

/** The props of `CheckBox`; its child is the text beside the box. */
export interface CheckBoxProps extends TextProps {
  /** Whether the box is checked. */
  isSelected?: boolean;
  /** Called when the user checks or unchecks the box. */
  onchange?(event: SelectedEvent): void;
}

/** The props of `ComboBox`: a drop-down the user picks one item from, by index. */
export interface ComboBoxProps extends WidgetProps {
  /** The text of each item. */
  items: readonly string[];
  /** The index of the selected item, from zero. */
  selectedIndex?: number;
  /** Typing in the box jumps to the item that matches. */
  isSearchable?: boolean;
  /** Called when the user selects another item. */
  onchange?(event: SelectedIndexEvent): void;
}

/** The props of `List`: items shown all at once, where selecting and activating are separate events. */
export interface ListProps extends WidgetProps {
  /** The text of each item. */
  items: readonly string[];
  /** The index of the selected item, from zero. */
  selectedIndex?: number;
  /** Called when the user selects an item. */
  onselect?(event: SelectedIndexEvent): void;
  /** A double click or Enter on an item. */
  onactivate?(event: SelectedIndexEvent): void;
}

/** The props of `ProgressBar`: a known share of the work, or motion alone while the share is unknown. */
export interface ProgressBarProps extends WidgetProps {
  /** From 0 to 1. */
  value?: number;
  /** Whether it shows motion alone, for work of unknown length. */
  isIndeterminate?: boolean;
}

/** The props of `Spinner`: the IDE's spinning icon, for work of unknown length; it takes only what every component takes. */
export type SpinnerProps = WidgetProps;

/** The props of `WebView`: a web page, from `src` or from `html`, that talks to the plugin in JSON messages. */
export interface WebViewProps extends WidgetProps {
  /** An absolute path to an HTML file, a folder holding `index.html`, or an `http(s)` URL. */
  src?: string;
  /** The page itself, as HTML; its relative links are read from `assetsRoot`. */
  html?: string;
  /** The one folder local files are served from; the folder of `src` when left out. */
  assetsRoot?: string;
  /** The height of the view, in pixels the IDE scales, until the page reports its own. */
  height?: number;
  /** The view takes the height of its page, which the injected script reports as the page grows and shrinks. */
  isAutoHeight?: boolean;
  /**
   * What the page may use of the machine, as an `iframe`'s `allow` says it: `"microphone"` lets a local page call
   * `getUserMedia({ audio: true })`. Nothing when left out, and never for an `http(s)` page.
   */
  allow?: "microphone";
  /** What the page posted with `acquireVsCodeApi().postMessage(data)`. */
  onmessage?(event: WebViewMessageEvent): void;
}

/** The props of `Icon`: a picture alone, from `name` (one of the IDE's) or `src` (a file's absolute path). */
export type IconProps = WidgetProps &
  (
    | {
        name: IconName;
        src?: never;
      }
    | {
        src: string;
        name?: never;
      }
  );
