import type { Snippet } from "svelte";
import type { ClassValue } from "svelte/elements";

import type { IconName } from "#src/icons/generated/icon-names.js";
import type { WebViewMessageEvent } from "#src/protocol/areas/ui/web-view.js";
import type { PopupPlacement } from "#src/protocol/names/popup.js";
import type {
  LinkEvent,
  NodeEvent,
  NumberEvent,
  SelectedEvent,
  SelectedIndexEvent,
  ValueEvent
} from "#src/protocol/names/widget-events.js";

/** How soon a screen reader says a live component's change. */
export type LiveMode = "assertive" | "polite";

/** What every component takes. */
export interface WidgetProps {
  /** Whether the user can use it; a disabled component is shown dimmed. */
  isEnabled?: boolean;
  /** Whether it is shown at all. */
  isVisible?: boolean;
  /** The text shown when the pointer rests on it. */
  tooltip?: string;
  /**
   * What a screen reader calls it, without its role ("Search", not "Search button"). When left out the name is the
   * component's text, its `tooltip`, its `placeholder`, or the words of its icon's name, in that order; an icon-only
   * component with none of them has no name, which `findUnnamedWidgets` reports.
   */
  label?: string;
  /** Extra words a screen reader says after the name; the `tooltip` when it says more than the name does. */
  description?: string;
  /** Makes a screen reader say the component's name as soon as it changes, without taking the focus: `"polite"` waits for the reader to finish, `"assertive"` interrupts it. */
  live?: LiveMode;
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

/** The props of `ScrollPane`, named as `JScrollPane` names them. */
export interface ScrollPaneProps extends ContainerProps {
  /** `"never"` holds the child at the pane's width, so its text wraps; `"asNeeded"` when left out. */
  horizontalScrollBarPolicy?: "asNeeded" | "never";
  /** Keeps the end in view while the content grows, until the user scrolls away from it. */
  isStickingToEnd?: boolean;
}

/** The props of `HtmlPane`: formatted text that wraps to its width. */
export interface HtmlPaneProps extends WidgetProps {
  /** The text, in the HTML Swing reads (HTML 3.2 with some CSS). Escape what you did not write yourself. */
  html: string;
  /** Called when the user clicks a link. */
  onlinkclick?(event: LinkEvent): void;
}

/** The props of `SvgImage`: a vector picture, drawn by the IDE and scaled down to the width it is given. */
export interface SvgImageProps extends WidgetProps {
  /** The SVG source. Its `width` and `height` (or `viewBox`) are the largest size it is drawn at. */
  svg: string;
  /** Plays the SVG's own animation (`<animate>`) while true; otherwise the picture is drawn still. */
  isAnimating?: boolean | undefined;
  /** What a screen reader calls the picture; required, because a picture carries meaning the user cannot read from text. */
  label: string;
}

/** The props of `Tooltip`: the IDE's tooltip with your components in it. */
export interface TooltipProps extends ContainerProps {
  /** What the pointer rests on; the first component of the snippet is the one that shows the tooltip. */
  anchor: Snippet;
}

/** The props of `Popup`: the IDE's popup, beside its anchor and inside the window. */
export interface PopupProps extends WidgetProps {
  /** What the popup opens beside, usually the button that opens it. */
  anchor: Snippet;
  /** What is in the popup; its size and layout are its own CSS. */
  children?: Snippet;
  /** Whether it is open; bind it to follow the user closing it. */
  isOpen?: boolean;
  /** The side of the anchor it prefers; `"bottom"` when left out. */
  placement?: PopupPlacement;
  /** Called when the user closes it, with Escape or a press outside. */
  onclose?(): void;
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
  /** Called when the user clicks a title, the selected one included, with its index. */
  onclick?(event: SelectedIndexEvent): void;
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
  /** Shows the text without letting it be changed; the user can still select and copy it. */
  isReadOnly?: boolean;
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

/** The props of `Switch`; its child is the text beside the switch. */
export interface SwitchProps extends TextProps {
  /** Whether the switch is on. */
  isSelected?: boolean;
  /** Called when the user flips the switch. */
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
  /** Draws one item with any component, in place of its text; the row grows to fit what it draws. */
  row?: Snippet<[ListRowInfo]>;
}

/** What a `List`'s `row` snippet is given. */
export interface ListRowInfo {
  /** The text of the item. */
  item: string;
  /** Its index. */
  index: number;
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

/** A device of the machine a web view's page may be allowed to use. */
export type WebViewPermission = "microphone" | "camera";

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
   * `getUserMedia({ audio: true })`, `"camera"` `getUserMedia({ video: true })`, and `["microphone", "camera"]`
   * both at once. Nothing when left out, and never for an `http(s)` page. Geolocation is not offered: the IDE's browser
   * has no way to answer a page's location request, so `navigator.geolocation` stays refused.
   */
  allow?: WebViewPermission | readonly WebViewPermission[];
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

/** One node of a `Tree`: the id names it to the app, and the host keeps what the user opened across changes. */
export interface TreeNode {
  /** Names the node: unique in the tree, and what `selectedId` and the events carry. */
  id: string;
  /** The text of the node when the tree has no `node` snippet; the id when left out. */
  label?: string;
  /** The nodes below it. */
  children?: readonly TreeNode[];
  /** Whether it starts open, the first time the tree sees it; the user's own opening and closing is kept after. */
  isExpanded?: boolean;
}

/** The props of `Tree`: the IDE's tree, whose nodes may be drawn with components of your own. */
export interface TreeProps extends WidgetProps {
  /** The top-level nodes. */
  nodes: readonly TreeNode[];
  /** Draws one node, with any component; the node's `label` is shown when left out. */
  node?: Snippet<[TreeNode]>;
  /** The id of the selected node, or null for none. */
  selectedId?: string | null;
  /** Called when the user selects a node. */
  onselect?(event: NodeEvent): void;
  /** A double click or Enter on a node. */
  onactivate?(event: NodeEvent): void;
}

/** One column of a `Table`. */
export interface TableColumn<Row> {
  /** Names the column. */
  id: string;
  /** The text of its header. */
  title: string;
  /** Its width, in pixels the IDE scales; the table shares the room when left out. */
  width?: number;
  /** The text of the cell of a row, when the table has no `cell` snippet. */
  text?(row: Row): string;
}

/** What a `Table`'s `cell` snippet is given. */
export interface TableCellInfo<Row> {
  /** The row. */
  row: Row;
  /** Its index. */
  rowIndex: number;
  /** The column. */
  column: TableColumn<Row>;
  /** Its index. */
  columnIndex: number;
}

/** The props of `Table`: the IDE's table, whose cells may be drawn with components of your own. */
export interface TableProps<Row> extends WidgetProps {
  /** The columns, left to right. */
  columns: readonly TableColumn<Row>[];
  /** The rows, top to bottom. */
  rows: readonly Row[];
  /** Draws one cell, with any component; the column's `text` is shown when left out. */
  cell?: Snippet<[TableCellInfo<Row>]>;
  /** The index of the selected row, or -1 for none. */
  selectedIndex?: number;
  /** Called when the user selects a row. */
  onselect?(event: SelectedIndexEvent): void;
  /** A double click or Enter on a row. */
  onactivate?(event: SelectedIndexEvent): void;
}

/** The props of `Dialog`: the IDE's modal dialog around your components, shown while `isOpen`. */
export interface DialogProps extends ContainerProps {
  /** The title of the dialog window. */
  title: string;
  /** Whether it is shown; the dialog sets it to false when the user ends it, so `bind:isOpen` follows. */
  isOpen?: boolean;
  /** The text of the OK button; "OK" when left out. */
  okText?: string;
  /** The text of the Cancel button; "Cancel" when left out. */
  cancelText?: string;
  /** Why OK cannot be pressed yet, shown in the dialog; null or an empty text means the input is valid. */
  error?: string | null;
  /** Called when the user presses OK, which is only possible while there is no `error`. */
  onok?(): void;
  /** Called when the user cancels, with Cancel, Escape or the window's close button. */
  oncancel?(): void;
}

/** The props of `SearchField`: the IDE's search field, with a magnifier, a clear button and a history list. */
export interface SearchFieldProps extends WidgetProps {
  /** The text. */
  value?: string;
  /** The hint shown while the field is empty. */
  placeholder?: string;
  /** The searches the history list offers, newest first; pressing Enter also adds the text to it. */
  history?: readonly string[];
  /** Called as the user types. */
  oninput?(event: ValueEvent): void;
  /** Called when the user presses Enter. */
  onsubmit?(event: ValueEvent): void;
}
