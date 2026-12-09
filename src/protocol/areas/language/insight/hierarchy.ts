import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { positionRequestSchema } from "#src/protocol/areas/language/document/language-document.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** What a hierarchy is asked for: the item at the caret, or the items one level from an item. */
export const HierarchyStep = {
  PREPARE: "prepare",
  SUPERTYPES: "supertypes",
  SUBTYPES: "subtypes",
  INCOMING: "incoming",
  OUTGOING: "outgoing"
} as const;

/** Type and call hierarchies: the host sends `hierarchy` as the tool window opens its nodes. */
export const HierarchyMessageType = {
  HIERARCHY: "hierarchy"
} as const;

/** One node of a hierarchy: a name and the place it opens. */
export const hierarchyItemSchema = z.object({
  name: z.string().min(1),
  /** The file the item is in, by its full path. */
  path: z.string().min(1),
  /** Where in that file; opening the node puts the caret there. */
  offset: nonNegativeSchema,
  /** Shown beside the name, such as the module. */
  detail: z.string().exactOptional(),
  /** Anything the next step needs; it comes back with the item. */
  data: z.json().exactOptional()
});

/** One node of a hierarchy: a name and the place it opens. */
export type HierarchyItem = z.infer<typeof hierarchyItemSchema>;

const hierarchyRequestSchema = z.union([
  positionRequestSchema.extend({ step: z.literal(HierarchyStep.PREPARE) }),
  z.object({
    provider: z.string().min(1),
    step: z.enum([HierarchyStep.SUPERTYPES, HierarchyStep.SUBTYPES, HierarchyStep.INCOMING, HierarchyStep.OUTGOING]),
    item: hierarchyItemSchema
  })
]);

const hierarchyAnswerSchema = z.array(hierarchyItemSchema);

/** What each message of this area carries and what answering it returns. */
export interface HierarchyProtocolMap {
  [HierarchyMessageType.HIERARCHY]: ProtocolWithReturn<z.infer<typeof hierarchyRequestSchema>, HierarchyItem[]>;
}

export const HIERARCHY_SCHEMAS = {
  [HierarchyMessageType.HIERARCHY]: {
    data: hierarchyRequestSchema,
    returns: hierarchyAnswerSchema
  }
} as const satisfies Record<keyof HierarchyProtocolMap, MessageSchemas>;
