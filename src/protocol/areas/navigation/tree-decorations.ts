import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { iconSchema } from "#src/protocol/areas/language/document/language-document.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Project view decorations: the host asks about the files and folders it is about to draw. */
export const TreeDecorationsMessageType = {
  TREE_DECORATIONS: "treeDecorations"
} as const;

const treeNodeSchema = z.object({
  /** The absolute path of the file or folder, with forward slashes. */
  path: z.string().min(1),
  name: z.string(),
  isDirectory: z.boolean()
});

/** A file or folder of the project view: what the `run` of a tree decorator is given. */
export type TreeNode = z.infer<typeof treeNodeSchema>;

/** How a node looks, shared by a decoration of a file, a node of your own and an item of the Services view. */
export const treeLookShape = {
  /** A short text after the name. */
  badge: z.string().min(1).optional(),
  /** The colour of the badge: `#rrggbb` or `#rrggbbaa`. */
  color: z
    .string()
    .regex(/^#(?:[\da-fA-F]{6}|[\da-fA-F]{8})$/u, "color is #rrggbb or #rrggbbaa")
    .optional(),
  tooltip: z.string().min(1).optional(),
  icon: iconSchema.optional()
};

export const treeDecorationSchema = z.strictObject({
  ...treeLookShape,
  /** Leaves the file or folder out of the project view. */
  isHidden: z.boolean().optional()
});

/** How one file or folder looks in the project view; what is left out stays as the IDE has it. */
export type TreeDecoration = z.infer<typeof treeDecorationSchema>;

/** How a node looks: a badge after its name, the badge's colour, a tooltip and an icon. */
export type TreeLook = Omit<TreeDecoration, "isHidden">;

/**
 * A node put under a file or folder: `{ path }` alone is that file or folder itself, moved here when it stood beside
 * the group; with a `label` it is a node of your own, which groups its `children` and opens `path` on a double click.
 */
export type TreeItem =
  | (TreeLook & {
      label: string;
      path?: string | undefined;
      children?: TreeItem[] | undefined;
    })
  | {
      path: string;
      label?: undefined;
    };

export const treeItemSchema: z.ZodType<TreeItem> = z.lazy(() =>
  z.union([
    z.strictObject({
      ...treeLookShape,
      /** Unique among the nodes beside it. */
      label: z.string().min(1),
      path: z.string().min(1).optional(),
      children: z.array(treeItemSchema).optional()
    }),
    z.strictObject({ path: z.string().min(1) })
  ])
);

/** What the app answers for one node: its decoration and the nodes it puts under it. */
const treeEntrySchema = treeDecorationSchema.extend({ children: z.array(treeItemSchema).optional() });

const treeRequestSchema = z.object({
  provider: z.string().min(1),
  nodes: z.array(treeNodeSchema)
});
/** One entry per node asked about, in their order. */
const treeAnswerSchema = z.array(treeEntrySchema.nullable());

/** What each message of this area carries and what answering it returns. */
export interface TreeDecorationsProtocolMap {
  [TreeDecorationsMessageType.TREE_DECORATIONS]: ProtocolWithReturn<
    z.infer<typeof treeRequestSchema>,
    z.infer<typeof treeAnswerSchema>
  >;
}

export const TREE_DECORATIONS_SCHEMAS = {
  [TreeDecorationsMessageType.TREE_DECORATIONS]: {
    data: treeRequestSchema,
    returns: treeAnswerSchema
  }
} as const satisfies Record<keyof TreeDecorationsProtocolMap, MessageSchemas>;
