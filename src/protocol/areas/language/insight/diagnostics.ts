import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { FIX_WITHOUT_WORK, fixFields, isFixWithWork } from "#src/protocol/areas/language/completion/fixes.js";
import type { Fix } from "#src/protocol/areas/language/completion/fixes.js";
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
 * How the editor draws a problem beyond its severity, as LSP's `DiagnosticTag` names them: unused code is greyed
 * out, deprecated code struck through (`ProblemHighlightType.LIKE_UNUSED_SYMBOL` and `LIKE_DEPRECATED`).
 *
 * @see https://plugins.jetbrains.com/docs/intellij/annotator.html
 */
export const DiagnosticTag = {
  /** Code that is never used: drawn greyed out. */
  UNUSED: "unused",
  /** Code that is deprecated: drawn struck through. */
  DEPRECATED: "deprecated"
} as const;

/** One of `DiagnosticTag`'s values. */
export type DiagnosticTag = (typeof DiagnosticTag)[keyof typeof DiagnosticTag];

/**
 * A fix with where it is offered. With `scope: "file"` it is offered as an intention anywhere in the file (once,
 * however many problems list it). Its edits of the checked file apply only while the text is the version the
 * provider saw.
 */
const diagnosticFixSchema = z
  .object({
    ...fixFields,
    scope: z.enum(FixScope).optional()
  })
  .refine(isFixWithWork, FIX_WITHOUT_WORK);

/**
 * Another place that explains a problem, such as the first declaration of a duplicate: a link in the problem's
 * tooltip. Without `path` it is in the same file.
 */
const relatedLocationSchema = textRangeSchema.extend({
  path: z.string().min(1).optional(),
  message: z.string().min(1)
});

/** One problem in a document; without a severity it has the level its inspection is set to. */
const diagnosticSchema = textRangeSchema.extend({
  message: z.string().min(1),
  severity: z.enum(DiagnosticSeverity).optional(),
  tags: z.array(z.enum(DiagnosticTag)).optional(),
  related: z.array(relatedLocationSchema).optional(),
  fixes: z.array(diagnosticFixSchema).optional()
});

/** Every problem a provider found in a document, as the host gets them. */
export const diagnosticsSchema = z.array(diagnosticSchema);

/** A way to repair a problem, as a provider writes it: a fix, and where it is offered. */
export type DiagnosticFix = Fix & {
  /** `"file"` offers the fix anywhere in the file, not only on the problem. */
  readonly scope?: FixScope;
};

/** Another place that explains a problem: a link in its tooltip. */
export type RelatedLocation = z.infer<typeof relatedLocationSchema>;

/** One problem in a document, as a provider writes it. */
export type Diagnostic = Omit<z.input<typeof diagnosticSchema>, "fixes"> & {
  readonly fixes?: readonly DiagnosticFix[];
};

/** A document to check, with the values the user gave the inspection's settings. */
const diagnoseRequestSchema = documentRequestSchema.extend({
  options: z.record(z.string(), z.union([z.boolean(), z.number(), z.string()])).optional()
});

/** What each message of this area carries and what answering it returns. */
export interface DiagnosticsProtocolMap {
  [DiagnosticsMessageType.DIAGNOSE]: ProtocolWithReturn<
    z.infer<typeof diagnoseRequestSchema>,
    z.infer<typeof diagnosticsSchema>
  >;
}

export const DIAGNOSTICS_SCHEMAS = {
  [DiagnosticsMessageType.DIAGNOSE]: {
    data: diagnoseRequestSchema,
    returns: diagnosticsSchema
  }
} as const satisfies Record<keyof DiagnosticsProtocolMap, MessageSchemas>;
