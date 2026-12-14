import { z } from "zod";

import { HostPlace } from "#src/manifest/files.js";
import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass, VCS_MODULE } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { providerEntryModule } from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise } from "#src/pipeline/kinds/language/language-kind.js";
import type { LogCommit } from "#src/protocol/areas/project/log-column.js";
import { generatedClass, kotlinFile, kotlinString, pascalCase } from "#src/shims/kotlin.js";

type ColumnValues = (commits: readonly LogCommit[]) => MaybePromise<readonly (string | null | undefined)[]>;

/** What a column entrypoint says: its header, and the cells of the commits the Log shows. */
const columnOptionsSchema = z.strictObject({
  /** The header, and the name in the Log's column menu. */
  title: z.string().min(1),
  /** One cell per commit, in their order. */
  values: z.custom<ColumnValues>(
    value => typeof value === "function",
    "values is a function that returns one cell per commit: values(commits) { return commits.map(() => '') }"
  ),
  /** Shown without the user turning it on; true unless said otherwise. */
  isShownByDefault: z.boolean().default(true)
});

/** The options of a column entrypoint as it writes them. */
export type LogColumnOptions = z.input<typeof columnOptionsSchema>;

const BASE_NAME = "HostLogColumn";
const BASE_CLASS = hostClass(`vcslog.${BASE_NAME}`);

/** The key of `intellij-svelte.properties` the host reads the columns from. */
export const COLUMN_PROPERTY = "column";
const EXPORT_NAME = "column";

interface PlannedColumn {
  readonly name: string;
  readonly file: string;
  readonly title: string;
  readonly isShownByDefault: boolean;
  readonly className: string;
}

// The IDE takes one instance per class, so each column has a class of its own; what it shows is read from the properties
function columnClass({ name, className }: PlannedColumn) {
  return kotlinFile({
    name: className,
    imports: [BASE_CLASS],
    declaration: [
      "/** A VCS Log column of the plugin, generated from its `.column` entrypoint; do not edit. */",
      `class ${className} : ${BASE_NAME}(${kotlinString(name)})`
    ]
  });
}

/** `<name>.vcs-log-column.ts`: a column of the VCS Log (`vcsLogCustomColumn`). */
export const logColumnKind = {
  kind: "vcs-log-column",
  pattern: /^(?<name>[\w-]+)\.vcs-log-column$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: columnOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { title, isShownByDefault } = await readOptions();
    return {
      name,
      file,
      title,
      isShownByDefault,
      className: `${pascalCase(name)}LogColumn`
    };
  },
  pluginXml: planned =>
    planned.length === 0
      ? {}
      : {
          dependencies: [VCS_MODULE],
          extensions: planned.flatMap(({ className }) =>
            element({
              name: "vcsLogCustomColumn",
              attributes: {
                implementation: generatedClass(className)
              }
            })
          )
        },
  entryModule: planned =>
    providerEntryModule({
      planned: planned.map(column => ({
        ...column,
        filePatterns: []
      })),
      exportName: EXPORT_NAME,
      feature: "logColumnFeature"
    }),
  hostProperties(planned) {
    const properties: Record<string, string> = {};
    if (planned.length > 0) {
      properties[COLUMN_PROPERTY] = JSON.stringify(
        planned.map(({ name, title, isShownByDefault }) => ({
          provider: name,
          title,
          isShownByDefault
        }))
      );
    }

    return properties;
  },
  hostFiles: planned =>
    Object.fromEntries(
      planned.map(column => {
        const { path, text } = columnClass(column);
        return [`${HostPlace.KOTLIN}/${path}`, { content: text }] as const;
      })
    )
} satisfies EntrypointKindDefinition<typeof columnOptionsSchema, PlannedColumn>;
