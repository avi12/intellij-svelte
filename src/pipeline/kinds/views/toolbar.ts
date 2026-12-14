import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass, PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import { ActionGroup } from "#src/pipeline/kinds/actions/action-groups.js";
import { moduleSpecifier } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { actionIdOf } from "#src/protocol/areas/ui/actions.js";

/**
 * Where in the IDE's top bar (the main toolbar of the new UI) a toolbar widget sits.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/action-system.html
 */
export const ToolbarPlacement = {
  /** Beside the project and branch widgets. */
  LEFT: "left",
  /** In the middle, where the run configuration widget is. */
  CENTER: "center",
  /** Beside the search and settings buttons (the default). */
  RIGHT: "right"
} as const;

/** One of `ToolbarPlacement`'s values. */
export type ToolbarPlacement = (typeof ToolbarPlacement)[keyof typeof ToolbarPlacement];

/** The group of the IDE each placement adds the widget to. */
const PLACEMENT_GROUPS: Readonly<Record<ToolbarPlacement, ActionGroup>> = {
  [ToolbarPlacement.LEFT]: ActionGroup.MAIN_TOOLBAR_LEFT,
  [ToolbarPlacement.CENTER]: ActionGroup.MAIN_TOOLBAR_CENTER,
  [ToolbarPlacement.RIGHT]: ActionGroup.MAIN_TOOLBAR
};

/** What a toolbar widget may say about itself; all of it optional. */
const toolbarOptionsSchema = z.object({
  /** Where in the top bar it sits (`right` when left out). */
  placement: z.enum(ToolbarPlacement).default(ToolbarPlacement.RIGHT),
  /**
   * Its name, as the toolbar's Customize dialog and screen readers say it (the file's name when left out).
   *
   * @see https://plugins.jetbrains.com/docs/intellij/action-system.html
   */
  title: z.string().min(1).optional(),
  /** What it is for, shown where the IDE describes actions. */
  description: z.string().optional()
});

// A component with no module script exports no options: every one has a default
const toolbarExportSchema = toolbarOptionsSchema.prefault({});

/** The options of a toolbar widget as `<name>.toolbar.svelte` writes them, before the defaults are filled in. */
export type ToolbarItemOptions = z.input<typeof toolbarOptionsSchema>;

/** A toolbar widget as plugin.xml declares it and the bundle mounts it. */
interface PlannedToolbarWidget {
  /** The id of its action, which is also the surface its component fills. */
  readonly id: string;
  readonly text: string;
  readonly description: string | undefined;
  readonly group: ActionGroup;
  readonly file: string;
}

/** The host's action every toolbar widget is declared with: it shows the component in place of a button. */
export const TOOLBAR_WIDGET_CLASS = hostClass("toolbar.HostToolbarWidget");
const EXPORT_NAME = "toolbar";
const FEATURE = "toolbarWidgetsFeature";

/** `<name>.toolbar.svelte`: a component the IDE shows in its top bar, sized by its own CSS, beside the IDE's widgets. */
export const toolbarWidgetKind = {
  kind: "toolbarWidget",
  pattern: /^(?<name>[\w-]+)\.toolbar$/u,
  indexFile: "index.svelte",
  exportName: EXPORT_NAME,
  optionsSchema: toolbarExportSchema,
  async plan({ entrypoint: { name, file }, config, readOptions }) {
    const { placement, title: text = name, description } = await readOptions();
    return {
      // Apart from the ids of `<name>.command.ts`, so a command and a toolbar item may share a name
      id: actionIdOf({
        pluginId: config.manifest.id,
        name: `${name}.toolbar`
      }),
      text,
      description,
      group: PLACEMENT_GROUPS[placement],
      file
    };
  },
  pluginXml: planned => ({
    actions: planned.flatMap(({ id, text, description, group }) =>
      element({
        name: "action",
        attributes: {
          id,
          class: TOOLBAR_WIDGET_CLASS,
          text,
          description
        },
        body: element({
          name: "add-to-group",
          attributes: {
            "group-id": group,
            anchor: "first"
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
            ...planned.map(({ file }, i) => `import ToolbarWidget${i} from ${moduleSpecifier(file)};`)
          ],
          features: [
            `${FEATURE}([${planned.map(({ id }, i) => `{ id: ${JSON.stringify(id)}, component: ToolbarWidget${i} }`).join(", ")}])`
          ]
        }
} satisfies EntrypointKindDefinition<typeof toolbarExportSchema, PlannedToolbarWidget>;
