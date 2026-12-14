import { element } from "#src/pipeline/descriptor/xml.js";
import { PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import { ACTION_CLASS } from "#src/pipeline/kinds/actions/action.js";
import { exportOf, moduleSpecifier } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { iconHostFiles, planIcon } from "#src/pipeline/kinds/icon-resource.js";
import { actionIdOf } from "#src/protocol/areas/ui/actions.js";

import { TemplateKind, templateSchema } from "./template.ts";

const EXPORT_NAME = "fileTemplate";
const FEATURE = "fileTemplatesFeature";
/** The IDE's New menu, of the main menu and the Project view. */
const NEW_GROUP = "NewGroup";

interface PlannedFileTemplate {
  readonly name: string;
  readonly file: string;
  readonly actionId: string;
  readonly title: string;
  readonly description: string | undefined;
  readonly icon: string | undefined;
  readonly iconFile: string | undefined;
}

/**
 * `<name>.file-template.svelte`: an entry of the New menu that opens a dialog with the component as its step, then
 * creates what `generate` returns in the chosen folder.
 */
export const fileTemplateKind = {
  kind: TemplateKind.FILE,
  pattern: /^(?<name>[\w-]+)\.file-template$/u,
  indexFile: "index.svelte",
  exportName: EXPORT_NAME,
  optionsSchema: templateSchema,
  async plan({ entrypoint: { name, file }, config, readOptions }) {
    const { title, description, icon } = await readOptions();
    return {
      name,
      file,
      actionId: actionIdOf({
        pluginId: config.manifest.id,
        name: `new.${name}`
      }),
      title,
      description,
      ...planIcon({
        icon,
        name,
        file
      })
    };
  },
  pluginXml: planned => ({
    actions: planned.flatMap(({ actionId, title, description, icon }) =>
      element({
        name: "action",
        attributes: {
          id: actionId,
          class: ACTION_CLASS,
          text: title,
          description,
          icon
        },
        body: element({
          name: "add-to-group",
          attributes: {
            "group-id": NEW_GROUP,
            anchor: "last"
          }
        })
      })
    )
  }),
  entryModule: planned =>
    planned.length === 0
      ? {}
      : {
          imports: [
            `import { ${FEATURE} } from "${PACKAGE_NAME}";`,
            ...planned.map(
              (one, i) =>
                `import FileTemplate${i}, { ${exportOf({
                  planned: one,
                  fallback: EXPORT_NAME
                })} as fileTemplate${i} } from ${moduleSpecifier(one.file)};`
            )
          ],
          features: [
            `${FEATURE}({ ${planned.map(({ actionId }, i) => `${JSON.stringify(actionId)}: { component: FileTemplate${i}, options: fileTemplate${i} }`).join(", ")} })`
          ]
        },
  hostFiles: planned => Object.assign({}, ...planned.map(iconHostFiles))
} satisfies EntrypointKindDefinition<typeof templateSchema, PlannedFileTemplate>;
