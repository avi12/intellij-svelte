import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Live template functions: the host sends `templateFunction` when a template's expression calls one. */
export const TemplateFunctionMessageType = {
  TEMPLATE_FUNCTION: "templateFunction"
} as const;

const templateFunctionSchema = z.object({
  provider: z.string().min(1),
  name: z.string().min(1),
  /** What each argument of the expression reads at this moment. */
  args: z.array(z.string()),
  /** The file the template is being written into, when it has one. */
  path: z.string().exactOptional()
});

/** What each message of this area carries and what answering it returns. */
export interface TemplateFunctionProtocolMap {
  [TemplateFunctionMessageType.TEMPLATE_FUNCTION]: ProtocolWithReturn<
    z.infer<typeof templateFunctionSchema>,
    string | null
  >;
}

export const TEMPLATE_FUNCTION_SCHEMAS = {
  [TemplateFunctionMessageType.TEMPLATE_FUNCTION]: {
    data: templateFunctionSchema,
    returns: z.string().nullable()
  }
} as const satisfies Record<keyof TemplateFunctionProtocolMap, MessageSchemas>;
