import type { MenuEntry } from "#src/components/widget/menu/menu-entries.js";
import type { ScrollEvent, SelectedIndexEvent } from "#src/protocol/names/widget-events.js";

import type { ContainerProps, IconedProps, WidgetProps } from "./base.ts";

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
  /** Called as the pane scrolls. */
  onscroll?(event: ScrollEvent): void;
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
  /** Underlines the selected tab, also under a theme that draws tabs as filled boxes. */
  isUnderlined?: boolean;
  /** Called when the user selects another item. */
  onchange?(event: SelectedIndexEvent): void;
  /** Called when the user clicks a title, the selected one included, with its index. */
  onclick?(event: SelectedIndexEvent): void;
}

/** What a tab takes: its title, and an icon if it has one. */
export interface TabProps extends ContainerProps, IconedProps {
  /** The text on the tab's header. */
  title: string;
}

/** The props of `Toolbar`: a row (or column) of the IDE's toolbar buttons. */
export interface ToolbarProps extends WidgetProps {
  /** The buttons, left to right; `type` makes a toggle, a radio choice or a separator, `children` a drop-down. */
  items: readonly MenuEntry[];
  /** Whether the buttons run top to bottom. */
  isVertical?: boolean;
}
