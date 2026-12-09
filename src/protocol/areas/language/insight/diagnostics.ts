import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { textEditSchema } from "#src/protocol/areas/editor/documents.js";
import { documentRequestSchema, textRangeSchema } from "#src/protocol/areas/language/document/language-document.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Diagnostics: the host sends `diagnose` for a file one of the plugin's providers covers. */
export const DiagnosticsMessageType = {
  DIAGNOSE: "diagnose"
} as const;

/**
 * How serious a problem is, as the editor shows it: the inspection `level` of the IntelliJ Platform.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/code-inspections.html
 */
export const DiagnosticSeverity = {
  /** The problem is an error. */
  ERROR: "error",
  /** The problem is a warning. */
  WARNING: "warning",
  /** The problem is a weak warning. */
  WEAK_WARNING: "weakWarning",
  /** The problem is informational. */
  INFORMATION: "information"
} as const;

/** One of `DiagnosticSeverity`'s values. */
export type DiagnosticSeverity = (typeof DiagnosticSeverity)[keyof typeof DiagnosticSeverity];

/** Where a fix is offered: on the problem it belongs to (the default), or anywhere in the file. */
export const FixScope = {
  RANGE: "range",
  FILE: "file"
} as const;

/** One of `FixScope`'s values. */
export type FixScope = (typeof FixScope)[keyof typeof FixScope];

/**
 * A way to repair a problem: the replacements, every offset counted in the text the provider was given. With
 * `scope: "file"` it is offered as an intention anywhere in the file (once, however many problems list it), and it
 * is applied in one step only while the text is still the version the provider saw.
 */
const diagnosticFixSchema = z.object({
  title: z.string().min(1),
  edits: z.array(textEditSchema).min(1),
  scope: z.enum(FixScope).optional()
});

/** One problem in a document; without a severity it has the level its inspection is set to. */
const diagnosticSchema = textRangeSchema.extend({
  message: z.string().min(1),
  severity: z.enum(DiagnosticSeverity).optional(),
  fixes: z.array(diagnosticFixSchema).optional()
});

/** Every problem a provider found in a document. */
export const diagnosticsSchema = z.array(diagnosticSchema);

/** A way to repair a problem: a title for the Alt+Enter menu and the replacements it makes. */
export type DiagnosticFix = z.infer<typeof diagnosticFixSchema>;

/** One problem in a document. */
export type Diagnostic = z.infer<typeof diagnosticSchema>;

/** A document to check, with the values the user gave the inspection's settings. */
const diagnoseRequestSchema = documentRequestSchema.extend({
  options: z.record(z.string(), z.union([z.boolean(), z.number(), z.string()])).optional()
});

/** What each message of this area carries and what answering it returns. */
export interface DiagnosticsProtocolMap {
  [DiagnosticsMessageType.DIAGNOSE]: ProtocolWithReturn<z.infer<typeof diagnoseRequestSchema>, Diagnostic[]>;
}

export const DIAGNOSTICS_SCHEMAS = {
  [DiagnosticsMessageType.DIAGNOSE]: {
    data: diagnoseRequestSchema,
    returns: diagnosticsSchema
  }
} as const satisfies Record<keyof DiagnosticsProtocolMap, MessageSchemas>;
