import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";

import { moduleSpecifier } from "./definition.ts";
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

/** `background.ts`: at most one; the build needs nothing it says, so it is bundled without being loaded. */
export const backgroundKind = {
  kind: "background",
  pattern: /^(?<name>background)$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: backgroundSchema,
  plan: ({ entrypoint: { file } }) => file,
  pluginXml: ([file]) => ({
    extensions:
      file === undefined
        ? []
        : element({
            name: "postStartupActivity",
            attributes: {
              implementation: STARTUP_ACTIVITY_CLASS
            }
          })
  }),
  entryModule: ([file]) =>
    file === undefined
      ? {}
      : {
          imports: [`import { ${EXPORT_NAME} } from ${moduleSpecifier(file)};`],
          definition: [EXPORT_NAME]
        }
} satisfies EntrypointKindDefinition<typeof backgroundSchema, string>;
