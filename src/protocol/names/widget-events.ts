import { z } from "zod";

/** What a text input reports when its text changes or Enter is pressed. */
export const valueEventSchema = z.object({ value: z.string() });

/** What a number field reports when its value changes. */
export const numberEventSchema = z.object({ value: z.number() });

/** What a check box reports when it is toggled. */
export const selectedEventSchema = z.object({ isSelected: z.boolean() });

/** What a list, a combo box or a tab strip reports; -1 when nothing is selected. */
export const selectedIndexEventSchema = z.object({ selectedIndex: z.int().min(-1) });

/** What an `HtmlPane` reports when a link is clicked. */
export const linkEventSchema = z.object({ href: z.string() });

/** What a text area reports when its caret or selection moves. */
export const selectionRangeEventSchema = z.object({
  selectionStart: z.int().min(0),
  selectionEnd: z.int().min(0)
});

/** The payload of `onselectionchange`: where the selection starts and ends; equal ends are the caret. */
export type SelectionRangeEvent = z.infer<typeof selectionRangeEventSchema>;

/** What a scroll pane reports when it scrolls. */
export const scrollEventSchema = z.object({ scrollTop: z.int() });

/** The payload of `onscroll`: how far down the pane is scrolled, in pixels. */
export type ScrollEvent = z.infer<typeof scrollEventSchema>;

/** The payload of `onlinkclick`: the link's `href` as written. */
export type LinkEvent = z.infer<typeof linkEventSchema>;
/** The payload of `oninput` and `onsubmit`: the whole text, not the change. */
export type ValueEvent = z.infer<typeof valueEventSchema>;
/** The payload of a number field's `oninput`: the number after the change. */
export type NumberEvent = z.infer<typeof numberEventSchema>;
/** The payload of a check box's `onchange`: the state after the toggle. */
export type SelectedEvent = z.infer<typeof selectedEventSchema>;
/** The payload of a selection event: the index of the item, or -1 for none. */
export type SelectedIndexEvent = z.infer<typeof selectedIndexEventSchema>;

/** What a list or a table reports: the lead row (-1 for none) and every selected one. */
export const rowSelectionEventSchema = selectedIndexEventSchema.extend({
  selectedIndices: z.array(z.int().min(0)).default([])
});

/** The payload of a list's and a table's `onselect` and `onactivate`. */
export type RowSelectionEvent = z.infer<typeof rowSelectionEventSchema>;

/** What a tree reports: the lead node (null for none) and every selected one. */
export const nodeSelectionEventSchema = z.object({
  id: z.string().nullable(),
  selectedIds: z.array(z.string()).default([])
});

/** The payload of a tree's `onselect` and `onactivate`: the lead node's id and every selected one. */
export type NodeSelectionEvent = z.infer<typeof nodeSelectionEventSchema>;

/** Where on a component the pointer was: the row of a list or table, the node of a tree, and what is selected. */
export const itemTargetSchema = z.object({
  x: z.int(),
  y: z.int(),
  index: z.int().min(0).nullable(),
  id: z.string().nullable(),
  selectedIndices: z.array(z.int().min(0)),
  selectedIds: z.array(z.string())
});

/** What a `contextMenu` function is given. */
export type ItemTarget = z.infer<typeof itemTargetSchema>;

/** The item of a menu or a toolbar the user chose. */
export const menuClickEventSchema = z.object({ id: z.string().min(1) });

/**
 * Where a drop lands relative to the item under it.
 */
export const DropPosition = {
  /** Above the item. */
  BEFORE: "before",
  /** On the item, or on the component itself. */
  ON: "on",
  /** Below the item. */
  AFTER: "after"
} as const;

/** One of `DropPosition`'s values. */
export type DropPosition = (typeof DropPosition)[keyof typeof DropPosition];

/** What a drop carries. */
export const dropEventSchema = itemTargetSchema
  .pick({
    x: true,
    y: true,
    index: true,
    id: true
  })
  .extend({
    position: z.enum(DropPosition),
    /** What was dragged, by type: `data["text/plain"]`. */
    data: z.record(z.string(), z.string()),
    /** The paths of the files dropped: from the Project view, the file manager or another component. */
    files: z.array(z.string()),
    /** What was selected in the component of this plugin the drag started on, or null for a drag from elsewhere. */
    source: itemTargetSchema
      .pick({
        selectedIndices: true,
        selectedIds: true
      })
      .nullable()
  });

/** The payload of `ondrop`. */
export type DropEvent = z.infer<typeof dropEventSchema>;

/** How a drag ended; `none` when nothing took it. */
export const dragEndEventSchema = z.object({ dropEffect: z.enum(["copy", "move", "none"]) });

/** The payload of `ondragend`. */
export type DragEndEvent = z.infer<typeof dragEndEventSchema>;
