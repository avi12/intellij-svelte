import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { DiagnosticSeverity } from "#src/protocol/areas/language/diagnostics.js";
import type { Diagnostic } from "#src/protocol/areas/language/diagnostics.js";
import type { LanguageDocument } from "#src/protocol/areas/language/language-document.js";

import { filePatternsSchema, providerEntryModule, providerProperties, runSchema } from "./language-kind.ts";
import type { MaybePromise, PlannedProvider } from "./language-kind.ts";

type DiagnosticsRun = (document: LanguageDocument) => MaybePromise<readonly Diagnostic[]>;

/** What a diagnostics entrypoint says about itself: the files it checks, how its inspection is listed, and the check. */
const diagnosticsOptionsSchema = z.object({
  /** Globs naming the files the inspection covers, for example `["*.md"]`. */
  filePatterns: filePatternsSchema,
  /**
   * The `shortName` of the inspection, unique in the IDE; by default the plugin's id and the file's name.
   *
   * @see https://plugins.jetbrains.com/docs/intellij/code-inspections.html
   */
  shortName: z
    .string()
    .regex(
      /^[A-Za-z][\w.-]*$/u,
      "shortName is one word of letters, digits, dots, dashes and underscores, like TodoLine"
    )
    .optional(),
  /**
   * The `displayName` in Settings > Editor > Inspections; by default the file's name in words.
   *
   * @see https://plugins.jetbrains.com/docs/intellij/code-inspections.html
   */
  displayName: z.string().min(1).optional(),
  /**
   * HTML shown beside the inspection in the settings: its inspection description.
   *
   * @see https://plugins.jetbrains.com/docs/intellij/code-inspections.html
   */
  description: z.string().min(1).optional(),
  /**
   * The `level` of the inspection: the severity of a problem that names none, until the user changes it in the settings.
   *
   * @see https://plugins.jetbrains.com/docs/intellij/code-inspections.html
   */
  level: z.enum(DiagnosticSeverity).default(DiagnosticSeverity.WARNING),
  /**
   * The `enabledByDefault` of the inspection: whether it is on until the user turns it off in the settings.
   *
   * @see https://plugins.jetbrains.com/docs/intellij/code-inspections.html
   */
  isEnabledByDefault: z.boolean().default(true),
  /** Checks a document and returns its problems. */
  run: runSchema<DiagnosticsRun>()
});

/** The options of a diagnostics provider as an entrypoint writes them, before the defaults are filled in. */
export type DiagnosticsOptions = z.input<typeof diagnosticsOptionsSchema>;

/** A diagnostics provider as plugin.xml lists its inspection and the host asks it. */
interface PlannedDiagnostics extends PlannedProvider {
  readonly shortName: string;
  readonly displayName: string;
  readonly description: string;
  readonly groupName: string;
  readonly level: DiagnosticSeverity;
  readonly isEnabledByDefault: boolean;
}

/** The host's annotator, which asks every provider while the user edits. */
export const EXTERNAL_ANNOTATOR_CLASS = hostClass("diagnostics.HostExternalAnnotator");

/** The host's inspection: one class, declared once per provider under that provider's short name. */
export const INSPECTION_CLASS = hostClass("diagnostics.HostInspection");

/** The key of `intellij-svelte.properties` the host reads the diagnostics providers from. */
export const DIAGNOSTICS_PROPERTY = "diagnostics";
const EXPORT_NAME = "diagnostics";
const ANY_LANGUAGE = "";

/** How plugin.xml spells each level. */
const INSPECTION_LEVELS: Readonly<Record<DiagnosticSeverity, string>> = {
  [DiagnosticSeverity.ERROR]: "ERROR",
  [DiagnosticSeverity.WARNING]: "WARNING",
  [DiagnosticSeverity.WEAK_WARNING]: "WEAK WARNING",
  [DiagnosticSeverity.INFORMATION]: "INFORMATION"
};

function words(name: string) {
  return name.split(/[^A-Za-z0-9]+/u).filter(word => word.length > 0);
}

function capitalize(word: string) {
  return `${word.charAt(0).toUpperCase()}${word.slice(1)}`;
}

function inspectionElement({ shortName, displayName, groupName, level, isEnabledByDefault }: PlannedDiagnostics) {
  return element({
    name: "localInspection",
    attributes: {
      shortName,
      displayName,
      groupName,
      enabledByDefault: String(isEnabledByDefault),
      level: INSPECTION_LEVELS[level],
      implementationClass: INSPECTION_CLASS
    }
  });
}

/**
 * `<name>.diagnostics.ts`: problems the editor underlines, with their fixes.
 * Each provider is one inspection of the IDE, so it can be switched off, set
 * to another level and run over the whole project.
 */
export const diagnosticsKind = {
  kind: "diagnostics",
  pattern: /^(?<name>[\w-]+)\.diagnostics$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: diagnosticsOptionsSchema,
  async plan({ entrypoint: { name, file }, config: { manifest }, readOptions }) {
    const { filePatterns, shortName, displayName, description, level, isEnabledByDefault } = await readOptions();
    const title = displayName ?? capitalize(words(name).join(" "));
    return {
      name,
      file,
      filePatterns,
      shortName: shortName ?? words(`${manifest.id} ${name}`).map(capitalize).join(""),
      displayName: title,
      description: description ?? title,
      groupName: manifest.name,
      level,
      isEnabledByDefault
    };
  },
  pluginXml: planned => ({
    extensions:
      planned.length === 0
        ? []
        : [
            ...element({
              name: "externalAnnotator",
              attributes: {
                language: ANY_LANGUAGE,
                implementationClass: EXTERNAL_ANNOTATOR_CLASS
              }
            }),
            ...planned.flatMap(inspectionElement)
          ]
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "diagnosticsFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: DIAGNOSTICS_PROPERTY,
      planned,
      describe: ({ shortName, description }) => ({
        shortName,
        description
      })
    })
} satisfies EntrypointKindDefinition<typeof diagnosticsOptionsSchema, PlannedDiagnostics>;
