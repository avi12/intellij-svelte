import { z } from "zod";

import { sentenceOf } from "#src/lib/title.js";
import { HostPlace } from "#src/manifest/files.js";
import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { providerEntryModule, providerProperties, runSchema } from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise, PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";
import { generatedClass, kotlinFile, kotlinString, pascalCase } from "#src/shims/kotlin.js";

/** What a before-run task is told about the run it precedes. */
export interface BeforeRunContext {
  readonly configurationName: string;
  readonly projectPath: string | null;
}

/** `false` or a thrown error stops the run. */
type BeforeRun = (context: BeforeRunContext) => MaybePromise<boolean | void>;

const beforeRunOptionsSchema = z.object({
  /** The name under "Before launch" in a run configuration; by default the file's name in words. */
  name: z.string().min(1).optional(),
  /** Whether every new run configuration lists the task, instead of only those the user adds it to. */
  isAddedByDefault: z.boolean().default(false),
  run: runSchema<BeforeRun>()
});

/** The options of a before-run task as an entrypoint writes them. */
export type BeforeRunOptions = z.input<typeof beforeRunOptionsSchema>;

interface PlannedBeforeRun extends PlannedProvider {
  readonly id: string;
  readonly title: string;
  readonly isAddedByDefault: boolean;
}

const BASE_NAME = "HostBeforeRunProvider";

/** The key of `intellij-svelte.properties` the host reads the before-run tasks from. */
const BEFORE_RUN_PROPERTY = "beforeRun";
const EXPORT_NAME = "beforeRun";

function classNameOf(name: string) {
  return `${pascalCase(name)}BeforeRunProvider`;
}

/** `<name>.before-run.ts`: a step a run configuration can do before it starts. */
export const beforeRunKind = {
  kind: "before-run",
  pattern: /^(?<name>[\w-]+)\.before-run$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: beforeRunOptionsSchema,
  async plan({ entrypoint: { name, file }, config: { manifest }, readOptions }) {
    const { name: title = sentenceOf(name), isAddedByDefault } = await readOptions();
    return {
      name,
      file,
      filePatterns: [],
      id: `${manifest.id}.beforeRun.${name}`,
      title,
      isAddedByDefault
    };
  },
  pluginXml: planned => ({
    extensions: planned.flatMap(({ name }) =>
      element({
        name: "stepsBeforeRunProvider",
        attributes: {
          implementation: generatedClass(classNameOf(name))
        }
      })
    )
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "beforeRunFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: BEFORE_RUN_PROPERTY,
      planned,
      describe: ({ id, title, isAddedByDefault }) => ({
        id,
        title,
        isAddedByDefault
      })
    }),
  // plugin.xml cannot tell one shared class which task it is, so each gets a subclass that only says so
  hostFiles: planned =>
    Object.fromEntries(
      planned.map(({ name }) => {
        const { path, text } = kotlinFile({
          name: classNameOf(name),
          imports: [hostClass(`run.before.${BASE_NAME}`), "com.intellij.openapi.project.Project"],
          declaration: [
            "/** A before-run task of the plugin, generated from its `.before-run` entrypoint; do not edit. */",
            `class ${classNameOf(name)}(project: Project) : ${BASE_NAME}(project, ${kotlinString(name)})`
          ]
        });
        return [`${HostPlace.KOTLIN}/${path}`, { content: text }] as const;
      })
    )
} satisfies EntrypointKindDefinition<typeof beforeRunOptionsSchema, PlannedBeforeRun>;
