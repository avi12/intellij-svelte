import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import { moduleSpecifier } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { iconHostFiles, planIcon } from "#src/pipeline/kinds/icon-resource.js";

/**
 * The side of the screen a tool window is displayed on: the `anchor` attribute of the `toolWindow` extension.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/tool-windows.html
 */
export const ToolWindowAnchor = {
  /** The tool window docks on the left side of the screen. */
  LEFT: "left",
  /** The tool window docks on the right side of the screen. */
  RIGHT: "right",
  /** The tool window docks at the bottom of the screen. */
  BOTTOM: "bottom"
} as const;

/** One of `ToolWindowAnchor`'s values. */
export type ToolWindowAnchor = (typeof ToolWindowAnchor)[keyof typeof ToolWindowAnchor];

/** What a tool window entrypoint may say about itself; all of it optional. */
const toolWindowOptionsSchema = z.object({
  /**
   * The `id` of the tool window: the text displayed on the tool window button.
   *
   * @see https://plugins.jetbrains.com/docs/intellij/tool-windows.html
   */
  title: z.string().min(1).optional(),
  /**
   * The side of the screen the tool window is displayed on (`right` when left out).
   *
   * @see https://plugins.jetbrains.com/docs/intellij/tool-windows.html
   */
  anchor: z.enum(ToolWindowAnchor).default(ToolWindowAnchor.RIGHT),
  /**
   * The `icon` to display on the tool window button: an `AllIcons.` name, or an `.svg` or `.png` file relative to the project (a `name_dark.svg` beside it is used in dark themes).
   *
   * @see https://plugins.jetbrains.com/docs/intellij/tool-windows.html
   */
  icon: z.string().min(1).optional()
});

// A component with no module script exports no options: every one has a default.
const toolWindowExportSchema = toolWindowOptionsSchema.prefault({});

/** The options of a tool window as an entrypoint writes them, before the defaults are filled in. */
export type ToolWindowOptions = z.input<typeof toolWindowOptionsSchema>;

/** A tool window as plugin.xml declares it and the bundle mounts it. */
interface PlannedToolWindow {
  readonly id: string;
  readonly anchor: string;
  readonly icon: string | undefined;
  readonly iconFile?: string | undefined;
  readonly file: string;
}

/** The host's factory every tool window is declared with. */
export const TOOL_WINDOW_FACTORY_CLASS = hostClass("surface.HostToolWindowFactory");

/** `<name>.toolwindow.svelte`: a component the IDE shows in a tool window, named by its title or its file. */
export const toolWindowKind = {
  kind: "toolWindow",
  pattern: /^(?<name>[\w-]+)\.toolwindow$/u,
  indexFile: "index.svelte",
  exportName: "toolWindow",
  optionsSchema: toolWindowExportSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { title, anchor, icon } = await readOptions();
    const planned = planIcon({
      icon,
      name: `toolwindow-${name}`,
      file
    });
    return {
      id: title ?? name,
      anchor,
      ...planned,
      file
    };
  },
  pluginXml: planned => ({
    extensions: planned.flatMap(({ id, anchor, icon }) =>
      element({
        name: "toolWindow",
        attributes: {
          id,
          anchor,
          icon,
          factoryClass: TOOL_WINDOW_FACTORY_CLASS
        }
      })
    )
  }),
  entryModule: planned => ({
    imports: planned.map(({ file }, i) => `import ToolWindow${i} from ${moduleSpecifier(file)};`),
    definition: [`toolWindows: { ${planned.map(({ id }, i) => `${JSON.stringify(id)}: ToolWindow${i}`).join(", ")} }`]
  }),
  hostFiles: planned => Object.assign({}, ...planned.map(iconHostFiles)),
  devOpenHint: planned => planned[0]?.id
} satisfies EntrypointKindDefinition<typeof toolWindowExportSchema, PlannedToolWindow>;
