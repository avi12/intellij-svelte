import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { textRangeSchema } from "#src/protocol/areas/language/document/language-document.js";
import type { TextRange } from "#src/protocol/areas/language/document/language-document.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The syntax tree the IDE parsed a file into: the app asks. */
export const SyntaxTreeMessageType = {
  READ_SYNTAX_TREE: "readSyntaxTree"
} as const;

/** Which tree of a file is read. */
export const SyntaxView = {
  /** The language's own tree. */
  PSI: "psi",
  /** The IDE's language-independent tree of Java, Kotlin and other JVM code (UAST): `UClass`, `UMethod`... */
  UAST: "uast"
} as const;

/** A node or token of a file's syntax tree; `start..end` are offsets of the file's text. */
export type SyntaxNode = TextRange & {
  /** The rule or token that made it; a literal's is its text. */
  readonly type: string;
  /** The name of a node that declares or calls one. */
  readonly name?: string;
  /** What the parser expected, on a node that is a syntax error. */
  readonly error: string | null;
  /** Its parts in order, spacing left out; none for a token. */
  readonly children: readonly SyntaxNode[];
};

const syntaxNodeSchema: z.ZodType<SyntaxNode, SyntaxNode> = textRangeSchema.extend({
  type: z.string(),
  name: z.string().exactOptional(),
  error: z.string().nullable(),
  get children() {
    return z.array(syntaxNodeSchema).readonly();
  }
});

const syntaxTreeRequestSchema = z.object({
  path: z.string().min(1),
  view: z.enum(SyntaxView)
});

/** What each message of this area carries and what answering it returns. */
export interface SyntaxTreeProtocolMap {
  [SyntaxTreeMessageType.READ_SYNTAX_TREE]: ProtocolWithReturn<
    z.infer<typeof syntaxTreeRequestSchema>,
    SyntaxNode | null
  >;
}

export const SYNTAX_TREE_SCHEMAS = {
  [SyntaxTreeMessageType.READ_SYNTAX_TREE]: {
    data: syntaxTreeRequestSchema,
    returns: syntaxNodeSchema.nullable()
  }
} as const satisfies Record<keyof SyntaxTreeProtocolMap, MessageSchemas>;
