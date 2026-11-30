import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import type { EntrypointKindDefinition, HostFile } from "#src/pipeline/kinds/definition.js";
import { filePatternSchema } from "#src/pipeline/kinds/language/language-kind.js";

// What the cosmetic kinds (file icons, editor tabs, project view badges) have
// in common: a file is a table from a glob on the file name to what the IDE
// shows for the files it matches, the first match winning. The table is data
// the host reads at once, so no question goes to Node while the IDE paints.

const HEX = "#(?:[\\da-f]{6}|[\\da-f]{8})";
const RULE_COLOR = new RegExp(String.raw`^(?:${HEX}|light-dark\(\s*${HEX}\s*,\s*${HEX}\s*\))$`, "iu");

/** The colour a rule names: `#rrggbb`, `#rrggbbaa` with transparency, or a `light-dark(#light, #dark)` pair. */
export const colorSchema = z
  .string()
  .regex(RULE_COLOR, "a colour is written #rrggbb, #rrggbbaa or light-dark(#light, #dark), for example #2e7d32");

/**
 * The schema of the table a cosmetic entrypoint exports.
 *
 * @param ruleSchema - What the IDE shows for the files a pattern matches.
 * @returns A schema of an object from file-name patterns (`*.test.ts`, `Dockerfile*`) to rules.
 */
function fileRulesSchema<Rule extends z.ZodType>(ruleSchema: Rule) {
  return z
    .record(z.string(), ruleSchema)
    .refine(table => Object.keys(table).length > 0, {
      error: 'name at least one file pattern, for example { "*.test.ts": ... }'
    })
    .superRefine((table, context) => {
      for (const pattern of Object.keys(table)) {
        const checked = filePatternSchema.safeParse(pattern);
        for (const { message } of checked.success ? [] : checked.error.issues) {
          context.addIssue({
            code: "custom",
            message: `"${pattern}": ${message}`
          });
        }
      }
    });
}

/** What one entrypoint of a cosmetic kind keeps: its rules as the host reads them, and the files they need. */
export interface PlannedRules {
  readonly name: string;
  readonly file: string;
  readonly rows: readonly Readonly<Record<string, unknown>>[];
  readonly files: Readonly<Record<string, HostFile>>;
}

/** What a rule becomes: the row the host reads (`pattern` is added), and the files of the host project it needs. */
export interface PlannedRow {
  readonly row: Readonly<Record<string, unknown>>;
  readonly files?: Readonly<Record<string, HostFile>>;
}

/**
 * Makes a kind of cosmetic entrypoint: `<name>.<suffix>.ts` exporting a table of patterns to rules, which the
 * host's providers (declared in `plugin.xml`) consult.
 *
 * @param options - The kind, its file's suffix and export, the key of `intellij-svelte.properties` the table goes to,
 *   the host classes to declare as `<extension point>: <class>`, the schema of a rule, and how a rule becomes a row.
 * @returns The definition for `KINDS`.
 */
export function fileRulesKind<Rule extends z.ZodType>({
  kind,
  suffix,
  exportName,
  property,
  providers,
  ruleSchema,
  planRule
}: {
  kind: string;
  suffix: string;
  exportName: string;
  property: string;
  providers: Readonly<Record<string, string>>;
  ruleSchema: Rule;
  planRule(context: { rule: z.output<Rule>; resourceName: string; file: string }): PlannedRow;
}) {
  const optionsSchema = fileRulesSchema(ruleSchema);
  const definition = {
    kind,
    pattern: new RegExp(`^(?<name>[\\w-]+)\\.${suffix}$`, "u"),
    indexFile: "index.ts",
    exportName,
    optionsSchema,
    async plan({ entrypoint: { name, file }, readOptions }) {
      const table = await readOptions();
      const planned = Object.entries(table).map(([pattern, rule], i) => {
        const { row, files } = planRule({
          rule,
          resourceName: `${kind}-${name}-${i}`,
          file
        });
        return {
          row: {
            pattern,
            ...row
          },
          files: files ?? {}
        };
      });
      const result: PlannedRules = {
        name,
        file,
        rows: planned.map(({ row }) => row),
        files: Object.assign({}, ...planned.map(({ files }) => files))
      };
      return result;
    },
    pluginXml: planned => ({
      extensions:
        planned.length === 0
          ? []
          : Object.entries(providers).flatMap(([name, implementation]) =>
              element({
                name,
                attributes: {
                  implementation
                }
              })
            )
    }),
    entryModule: () => ({}),
    hostProperties: planned =>
      planned.length === 0 ? {} : { [property]: JSON.stringify(planned.flatMap(({ rows }) => rows)) },
    hostFiles: planned => Object.assign({}, ...planned.map(({ files }) => files))
  } satisfies EntrypointKindDefinition<typeof optionsSchema, PlannedRules>;
  return definition;
}
