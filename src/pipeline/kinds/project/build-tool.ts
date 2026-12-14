import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass, PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import { exportOf, moduleSpecifier } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import type { MaybePromise } from "#src/pipeline/kinds/language/language-kind.js";
import type { BuildReload } from "#src/protocol/areas/project/build-tool.js";
import { templatePathSchema } from "#src/protocol/areas/project/templates.js";

/** A build tool the IDE watches the files of. */
export interface BuildToolOptions {
  /** The name the IDE shows, like "Make". */
  name: string;
  /** The files that define the project, relative to its folder; a change of one offers to reload. */
  settingsFiles: readonly string[];
  /** Reads the project again: runs when the user presses the IDE's reload button, or auto-reload does. */
  reload(context: BuildReload): MaybePromise<void>;
}

const buildToolSchema = z.object({
  name: z.string().min(1),
  settingsFiles: z.array(templatePathSchema).min(1, 'settingsFiles names the project\'s files, like ["Makefile"]'),
  reload: z.custom<BuildToolOptions["reload"]>(value => typeof value === "function", "reload is a function")
});

const STARTUP_CLASS = hostClass("surface.BuildToolStartupActivity");
const EXPORT_NAME = "buildTool";
const FEATURE = "buildToolsFeature";

interface PlannedBuildTool {
  readonly name: string;
  readonly file: string;
}

/**
 * `<name>.build-tool.ts`: a build tool whose settings files the IDE watches, with its "Load changes" button
 * (the external system's auto-reload).
 */
export const buildToolKind = {
  kind: "buildtool",
  pattern: /^(?<name>[\w-]+)\.build-tool$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: buildToolSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    await readOptions();
    return {
      name,
      file
    };
  },
  // The app starts with the project and names its tools itself, so an edit of a tool is only the app running again
  pluginXml: planned =>
    planned.length === 0
      ? {}
      : {
          extensions: element({
            name: "postStartupActivity",
            attributes: {
              implementation: STARTUP_CLASS
            }
          })
        },
  entryModule: planned =>
    planned.length === 0
      ? {}
      : {
          imports: [
            `import { ${FEATURE} } from "${PACKAGE_NAME}";`,
            ...planned.map(
              (one, i) =>
                `import { ${exportOf({
                  planned: one,
                  fallback: EXPORT_NAME
                })} as buildTool${i} } from ${moduleSpecifier(one.file)};`
            )
          ],
          features: [
            `${FEATURE}({ ${planned.map(({ name }, i) => `${JSON.stringify(name)}: buildTool${i}`).join(", ")} })`
          ]
        }
} satisfies EntrypointKindDefinition<typeof buildToolSchema, PlannedBuildTool>;
