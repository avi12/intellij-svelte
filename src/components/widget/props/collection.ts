import type { Snippet } from "svelte";

import type { NodeSelectionEvent, RowSelectionEvent } from "#src/protocol/names/widget-events.js";

import type { WidgetProps } from "./base.ts";

/** The props of `List`: items shown all at once, where selecting and activating are separate events. */
export interface ListProps extends WidgetProps {
  /** The text of each item. */
  items: readonly string[];
  /** The index of the selected item, from zero. */
  selectedIndex?: number;
  /** Whether the user can select several, as `<select multiple>`. */
  multiple?: boolean;
  /** With `multiple`, the indices of the selected items, from zero. */
  selectedIndices?: readonly number[];
  /** Called when the user selects an item. */
  onselect?(event: RowSelectionEvent): void;
  /** A double click or Enter on an item. */
  onactivate?(event: RowSelectionEvent): void;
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
  /** Whether the user can select several. */
  multiple?: boolean;
  /** One click activates a node that has no children, and opens or closes one that has, as in a menu. */
  isSingleClickActivated?: boolean;
  /**
   * A node with no children begins where its parent's arrow does, which leaves it that column for a mark of its
   * own, such as a menu's checkmark.
   */
  isLeafUnindented?: boolean;
  /** With `multiple`, the ids of the selected nodes. */
  selectedIds?: readonly string[];
  /** Called when the user selects a node. */
  onselect?(event: NodeSelectionEvent): void;
  /** A double click or Enter on a node. */
  onactivate?(event: NodeSelectionEvent): void;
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
  /** Whether the user can select several, as `<select multiple>`. */
  multiple?: boolean;
  /** With `multiple`, the indices of the selected rows, from zero. */
  selectedIndices?: readonly number[];
  /** Called when the user selects a row. */
  onselect?(event: RowSelectionEvent): void;
  /** A double click or Enter on a row. */
  onactivate?(event: RowSelectionEvent): void;
}
