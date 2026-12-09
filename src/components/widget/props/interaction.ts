import type { MenuEntry } from "#src/components/widget/menu/menu-entries.js";
import type { DragEndEvent, DropEvent, ItemTarget } from "#src/protocol/names/widget-events.js";

/** The context menu and the drag and drop every component takes. */
export interface InteractionProps {
  /**
   * The menu a right click (or the menu key) opens: the items, or a function that computes them for the row or node
   * under the pointer, as the menu opens.
   */
  contextMenu?: readonly MenuEntry[] | ((target: ItemTarget) => readonly MenuEntry[]);
  /** Whether the user can drag it, or the selected rows of a list, tree or table. */
  draggable?: boolean;
  /**
   * What a drag carries, by type, as `dataTransfer.setData` takes it: `"text/plain"` reaches editors and other apps,
   * `"text/uri-list"` (`file:` URLs, one per line) is dropped as files, and any other type is the plugin's own.
   */
  dragData?: Readonly<Record<string, string>>;
  /** Makes it a drop target for these types: `"Files"` for files, `"text/plain"`, or a type of `dragData`. */
  dropAccept?: readonly string[];
  /** Something of an accepted type was dropped on it. */
  ondrop?(event: DropEvent): void;
  /** A drag that started on it ended. */
  ondragend?(event: DragEndEvent): void;
}
