import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";

import { exportOf, moduleSpecifier } from "./definition.ts";
import type { EntrypointKindDefinition } from "./definition.ts";

/** What runs once when a project opens. */
const backgroundSchema = z.custom<() => void | Promise<void>>(
  value => typeof value === "function",
  "background is the function that runs when a project opens"
);

/** What `background.ts` exports. */
export type BackgroundMain = z.infer<typeof backgroundSchema>;

/** The host's activity that starts the app with the project instead of with its first surface. */
export const STARTUP_ACTIVITY_CLASS = hostClass("surface.HostStartupActivity");
const EXPORT_NAME = "background";

// `default as background`, or `background` when the file names its export so
function importedAs(exported: string) {
  return exported === EXPORT_NAME ? EXPORT_NAME : `${exported} as ${EXPORT_NAME}`;
}

/** `background.ts`: at most one; the build needs nothing it says, so it is bundled without being loaded. */
export const backgroundKind = {
  kind: "background",
  pattern: /^(?<name>background)$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: backgroundSchema,
  plan: ({ entrypoint: { file } }) => ({ file }),
  pluginXml: ([background]) => ({
    extensions:
      background === undefined
        ? []
        : element({
            name: "postStartupActivity",
            attributes: {
              implementation: STARTUP_ACTIVITY_CLASS
            }
          })
  }),
  entryModule([background]) {
    if (background === undefined) {
      return {};
    }

    const exportedAs = exportOf({
      planned: background,
      fallback: EXPORT_NAME
    });
    const exported = importedAs(exportedAs);
    return {
      imports: [`import { ${exported} } from ${moduleSpecifier(background.file)};`],
      definition: [EXPORT_NAME]
    };
  }
} satisfies EntrypointKindDefinition<typeof backgroundSchema, { readonly file: string }>;
