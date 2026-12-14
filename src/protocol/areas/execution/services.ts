import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { treeLookShape } from "#src/protocol/areas/navigation/tree-decorations.js";
import type { TreeLook } from "#src/protocol/areas/navigation/tree-decorations.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * The Services tool window: the host sends `serviceItems` when it shows a provider's group (and again after
 * `refreshProviders("services")`), and `serviceOpen` when the user double-clicks or jumps to an item.
 */
export const ServicesMessageType = {
  SERVICE_ITEMS: "serviceItems",
  SERVICE_OPEN: "serviceOpen"
} as const;

/**
 * An item of the Services view: `id` names it to `onOpen` and keeps it selected across refreshes, `label` is its
 * text, and the look (badge, colour, tooltip, icon) is the project view's; `path` opens a file on a double click.
 */
export type ServiceItem = TreeLook & {
  id: string;
  label: string;
  path?: string | undefined;
  children?: ServiceItem[] | undefined;
};

const serviceItemSchema: z.ZodType<ServiceItem> = z.lazy(() =>
  z.strictObject({
    ...treeLookShape,
    /** Unique among the items of the provider. */
    id: z.string().min(1),
    label: z.string().min(1),
    path: z.string().min(1).optional(),
    children: z.array(serviceItemSchema).optional()
  })
);

/** The items of one provider's group, in order. */
export const serviceItemsSchema = z.array(serviceItemSchema);

const serviceItemsRequestSchema = z.object({ provider: z.string().min(1) });

const serviceOpenSchema = serviceItemsRequestSchema.extend({ id: z.string().min(1) });

/** What each message of this area carries and what answering it returns. */
export interface ServicesProtocolMap {
  [ServicesMessageType.SERVICE_ITEMS]: ProtocolWithReturn<
    z.infer<typeof serviceItemsRequestSchema>,
    z.infer<typeof serviceItemsSchema>
  >;
  [ServicesMessageType.SERVICE_OPEN]: ProtocolWithReturn<z.infer<typeof serviceOpenSchema>, void>;
}

export const SERVICES_SCHEMAS = {
  [ServicesMessageType.SERVICE_ITEMS]: {
    data: serviceItemsRequestSchema,
    returns: serviceItemsSchema
  },
  [ServicesMessageType.SERVICE_OPEN]: {
    data: serviceOpenSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof ServicesProtocolMap, MessageSchemas>;
