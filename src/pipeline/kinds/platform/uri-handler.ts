import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass, PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import { exportOf, moduleSpecifier } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import type { MaybePromise } from "#src/pipeline/kinds/language/language-kind.js";

type HandleUri = (url: URL) => MaybePromise<void>;

/** What `uri-handler.ts` says: what runs when the IDE opens a link of the plugin. */
const uriHandlerSchema = z.strictObject({
  /**
   * Runs for each `jetbrains://<ide>/<plugin id>/<path>?<query>` link the IDE opens, given the link as a `URL`; a throw
   * shows its message to the user.
   */
  run: z.custom<HandleUri>(value => typeof value === "function", "run is a function: run(url) { ... }")
});

/** The options of `uri-handler.ts`. */
export type UriHandlerOptions = z.input<typeof uriHandlerSchema>;

interface PlannedUriHandler {
  readonly file: string;
}

/** The host's `JBProtocolCommand`, named by the plugin's id, which passes each link to the app's `run`. */
const COMMAND_CLASS = hostClass("uri.HostUriHandler");
const EXPORT_NAME = "uriHandler";
const FEATURE = "uriHandlerFeature";

/**
 * `uri-handler.ts`: at most one; the plugin's `jetbrains://<ide>/<plugin id>/...` links (`jbProtocolCommand`), as VS
 * Code's `window.registerUriHandler` takes `vscode://<publisher>.<name>/...` links.
 */
export const uriHandlerKind = {
  kind: "uri-handler",
  pattern: /^(?<name>uri-handler)$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: uriHandlerSchema,
  async plan({ entrypoint: { file }, readOptions }) {
    await readOptions();
    return { file };
  },
  pluginXml: ([handler]) => ({
    extensions:
      handler === undefined
        ? []
        : element({
            name: "jbProtocolCommand",
            attributes: {
              implementation: COMMAND_CLASS
            }
          })
  }),
  entryModule: ([handler]) =>
    handler === undefined
      ? {}
      : {
          imports: [
            `import { ${FEATURE} } from "${PACKAGE_NAME}";`,
            `import { ${exportOf({
              planned: handler,
              fallback: EXPORT_NAME
            })} as ${EXPORT_NAME} } from ${moduleSpecifier(handler.file)};`
          ],
          features: [`${FEATURE}(${EXPORT_NAME})`]
        }
} satisfies EntrypointKindDefinition<typeof uriHandlerSchema, PlannedUriHandler>;
